// T1081: read-only text view of an Antigravity CLI (agy) conversation transcript, for evidence of what a real agy
// session did (tool calls with their arguments, tool output, the model's replies). agy 1.5.x writes one JSON line
// per step to `<agy home>/brain/<conversation id>/.system_generated/logs/transcript_full.jsonl`
// (`<agy home>` = `~/.gemini/antigravity-cli`); field names as observed with agy 1.5.25.
//
// Nothing here writes into the agy home. Capability tokens (`batcap.*`) are masked.
//
// CLI:  node node_modules/tsx/dist/cli.mjs e2e/fixtures/agy-transcript.ts <conversation dir | transcript file> [fromStep]

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export interface AgyStep {
  step_index: number
  source?: string
  type?: string
  status?: string
  created_at?: string
  model?: string
  content?: string
  thinking?: string
  tool_calls?: Array<{ name: string; args?: Record<string, unknown> }>
}

export const AGY_HOME = path.join(os.homedir(), '.gemini', 'antigravity-cli')
const TRANSCRIPT = path.join('.system_generated', 'logs', 'transcript_full.jsonl')

export const maskTokens = (s: string): string => s.replace(/batcap\.[A-Za-z0-9._~+/=-]+/g, 'batcap.<masked>')

/** Conversation directories under `<agy home>/brain` whose transcript changed at or after `sinceMs`, newest first. */
export function recentConversations(sinceMs: number, home = AGY_HOME): string[] {
  const brain = path.join(home, 'brain')
  if (!fs.existsSync(brain)) return []
  return fs.readdirSync(brain)
    .map(d => path.join(brain, d))
    .filter(d => fs.existsSync(path.join(d, TRANSCRIPT)))
    .map(d => ({ d, m: fs.statSync(path.join(d, TRANSCRIPT)).mtimeMs }))
    .filter(x => x.m >= sinceMs)
    .sort((a, b) => b.m - a.m)
    .map(x => x.d)
}

export function readSteps(dirOrFile: string): AgyStep[] {
  const file = fs.statSync(dirOrFile).isDirectory() ? path.join(dirOrFile, TRANSCRIPT) : dirOrFile
  return fs.readFileSync(file, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l) as AgyStep)
}

/** The user's own words of a USER_INPUT step (the `<USER_REQUEST>` part, without the skill text agy appends). */
export function userRequest(step: AgyStep): string {
  const m = /<USER_REQUEST>\n?([\s\S]*?)\n?<\/USER_REQUEST>/.exec(step.content ?? '')
  return m ? m[1] : (step.content ?? '')
}

/** Readable text of the steps from `fromStep` on (tool output cut at `outputLimit` characters). */
export function stepsText(steps: AgyStep[], fromStep = 0, outputLimit = 6000): string {
  const out: string[] = []
  for (const s of steps) {
    if (s.step_index < fromStep) continue
    const head = `#${s.step_index} ${s.created_at ?? ''} ${s.type ?? ''}${s.model ? ` (${s.model})` : ''}`
    if (s.type === 'USER_INPUT') {
      out.push(`${head}\n【使用者】${userRequest(s)}`)
    } else if (s.type === 'PLANNER_RESPONSE') {
      const calls = (s.tool_calls ?? []).map(c => `【tool call】${c.name} ${JSON.stringify(c.args ?? {}, null, 1)}`).join('\n')
      out.push(`${head}\n【agy】${s.content ?? ''}${calls ? `\n${calls}` : ''}`)
    } else {
      const c = s.content ?? ''
      out.push(`${head}\n【輸出】${c.length > outputLimit ? `${c.slice(0, outputLimit)}\n…（截斷，共 ${c.length} 字）` : c}`)
    }
  }
  return maskTokens(out.join('\n\n'))
}

/** The `ask_question` tool calls from `fromStep` on: their arguments as given by the model. */
export function askQuestionCalls(steps: AgyStep[], fromStep = 0): Array<{ step: number; args: Record<string, unknown> }> {
  const calls: Array<{ step: number; args: Record<string, unknown> }> = []
  for (const s of steps) {
    if (s.step_index < fromStep) continue
    for (const c of s.tool_calls ?? []) if (/ask_question/i.test(c.name)) calls.push({ step: s.step_index, args: c.args ?? {} })
  }
  return calls
}

if (process.argv[1] && /agy-transcript\.ts$/.test(process.argv[1])) {
  const [target, from] = process.argv.slice(2)
  if (!target) { console.error('usage: agy-transcript.ts <conversation dir | transcript file> [fromStep]'); process.exit(2) }
  process.stdout.write(`${stepsText(readSteps(target), Number(from ?? 0))}\n`)
}
