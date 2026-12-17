import { expect, test } from 'claude-code/testing'

const BASE = { plugin: 'sticky-header', surface: 'terminal' } as const

test('the band repeats what the welcome header showed', async ($, on) => {
  on('session.model', () => ({ value: 'Opus 5.5' }))

  const welcome = await $.ui.mount({
    ...BASE,
    component: 'Welcome',
    props: { version: '2.1.348', model: 'Opus 5.5', plan: 'Claude Pro', cwd: '/Users/me', agent: null, isLive: true },
  })
  await welcome.unmount()

  const band = await $.ui.mount({ ...BASE, component: 'AbovePrompt',
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 100, scroll: { offset: 0, bodyRows: 19 }, view: {} },
  })
  expect(await band.find({ type: 'Text', text: /Claude Pro/ })).toBeDefined()
  expect(await band.find({ type: 'Text', text: /2\.1\.348/ })).toBeDefined()
  expect(await band.find({ type: 'Text', text: '/Users/me' })).toBeDefined()
  await band.unmount()
})
