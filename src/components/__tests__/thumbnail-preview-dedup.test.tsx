import { expect, it, vi } from 'vitest'
import { clearPreviewCache, subscribeToPreview, updatePreviewCache } from '../TerminalThumbnail'
it('notifies only changed text, including empty and Unicode values', () => {
  clearPreviewCache('dedup')
  const fn = vi.fn()
  const unsubscribe = subscribeToPreview('dedup', fn)
  for (const text of ['', '', '同一畫面', '同一畫面', '', '']) updatePreviewCache('dedup', text)
  expect(fn).toHaveBeenCalledTimes(3)
  unsubscribe()
  updatePreviewCache('dedup', 'changed')
  expect(fn).toHaveBeenCalledTimes(3)
  clearPreviewCache('dedup')
})
