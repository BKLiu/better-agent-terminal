/**
 * T1025 / BUG-254: `resyncTowerRoles` (src/stores/tower-role-resync.ts) asks main to resend every
 * Tower declaration to this window; the main-side timeline test is in
 * electron/__tests__/tower-role-restore.test.ts.
 */
import { describe, expect, it } from 'vitest'
import { resyncTowerRoles } from '../tower-role-resync'

describe('resyncTowerRoles (T1025)', () => {
  it('returns what main sent; logs only when something was sent', async () => {
    const logs: string[] = []
    expect(await resyncTowerRoles({ resendTowerRoles: async () => 3 }, m => logs.push(m))).toBe(3)
    expect(await resyncTowerRoles({ resendTowerRoles: async () => 0 }, m => logs.push(m))).toBe(0)
    expect(logs).toEqual(['[tower-role] resync: main sent 3 Tower declaration(s)'])
  })

  it('no call / a failed call / an odd answer → null, never throws', async () => {
    const logs: string[] = []
    expect(await resyncTowerRoles(undefined, m => logs.push(m))).toBeNull()
    expect(await resyncTowerRoles({}, m => logs.push(m))).toBeNull()
    expect(await resyncTowerRoles({ resendTowerRoles: async () => { throw new Error('No handler registered') } }, m => logs.push(m))).toBeNull()
    expect(await resyncTowerRoles({ resendTowerRoles: async () => 'x' as unknown as number }, m => logs.push(m))).toBeNull()
    expect(logs).toEqual([
      '[tower-role] resync skipped: main has no resend call',
      '[tower-role] resync skipped: main has no resend call',
      '[tower-role] resync failed: No handler registered',
    ])
  })

  it('a logger that throws (no debug API) changes nothing', async () => {
    const boom = () => { throw new Error('no logger') }
    await expect(resyncTowerRoles(undefined, boom)).resolves.toBeNull()
    await expect(resyncTowerRoles({ resendTowerRoles: async () => 2 }, boom)).resolves.toBe(2)
  })
})
