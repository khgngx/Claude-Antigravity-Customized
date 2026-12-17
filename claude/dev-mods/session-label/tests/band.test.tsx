import { expect, test } from 'claude-code/testing'

const BAND = { plugin: 'session-label', surface: 'terminal', component: 'AbovePrompt' } as const

test('the chip draws and opens the editor', async ($, on) => {
  on('session.cwd', () => ({ value: '/Users/me/Source/RMS-Vibe' }))
  const ui = await $.ui.mount({ ...BAND, props: {} })
  expect(await ui.find({ key: 'chip' })).toBeDefined()
  await ui.press({ key: 'chip' })
  expect(await ui.find({ key: 'name' })).toBeDefined()
  await ui.unmount()
})
