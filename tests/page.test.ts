import { expect, test } from 'vitest'
import page from '../index.html?raw'
import { TEXT } from '../src/view/messages.ts'

/** Runs the script of index.html. `isRead` says whether the browser has already read the text on the page. */
function startPage(isRead: boolean) {
  const loading = { textContent: 'Đang tải…' }
  const site = { isRead, isGameShown: false }
  let onError = (_: object) => {}
  let onRead = () => {}
  const window = {
    // Files that fail to load send an event that does not bubble, so only capturing hears it.
    addEventListener: (type: string, listener: typeof onError, isCapture: boolean) => {
      if (type === 'error' && isCapture) onError = listener
    },
  }
  const document = {
    getElementById: (id: string) => (id === 'loading' && site.isRead && !site.isGameShown ? loading : null),
    addEventListener: (type: string, listener: () => void) => { if (type === 'DOMContentLoaded') onRead = listener },
  }
  const script = page.match(/<script>([^]*?)<\/script>/)![1]
  new Function('window', 'document', script)(window, document)
  return { site, loading, fail: (target: object) => onError({ target }), read: () => { site.isRead = true; onRead() } }
}

const MODULE = { type: 'module' }

test('the script comes before the game, so that it hears it fail', () => {
  expect(page.indexOf('<script>')).toBeGreaterThan(-1)
  expect(page.indexOf('<script>')).toBeLessThan(page.indexOf('type="module"'))
})

test('says so when the game fails to load, in the words of the game', () => {
  const { loading, fail } = startPage(true)
  fail(MODULE)
  expect(loading.textContent).toBe(TEXT.loadError)
})

test('also when it fails before the browser has read the text', () => {
  const { loading, fail, read } = startPage(false)
  fail(MODULE)
  read()
  expect(loading.textContent).toBe(TEXT.loadError)
})

test('stays quiet about anything else, and once the game is on screen', () => {
  const { site, loading, fail } = startPage(true)
  for (const target of [{ type: 'image/png' }, {}]) fail(target)
  expect(loading.textContent).toBe('Đang tải…')
  site.isGameShown = true
  expect(() => fail(MODULE)).not.toThrow()
  expect(loading.textContent).toBe('Đang tải…')
})
