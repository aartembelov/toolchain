import { expect, test } from 'claude-code/testing'

import { toDrawable } from './patch'

const PATCH = 'diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1,2 +1,2 @@\n same\n-old\n+new\n'

const PANE = {
  plugin: 'toolchain',
  component: 'Pane',
  requestId: 'open-diff',
  surface: 'terminal',
  props: {
    title: 'Diff',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

test('a cut hunk keeps counts that match its lines', () => {
  const whole = toDrawable(PATCH, 1000)
  expect(whole.isCut).toBe(false)
  expect(whole.patch.startsWith('@@ -1,2 +1,2 @@')).toBe(true)
  const cut = toDrawable(PATCH, 27)
  expect(cut.isCut).toBe(true)
  expect(cut.patch).toBe('@@ -1,2 +1,1 @@\n same\n-old')
})

for (const [status, opens] of [[' M a.ts\n', true], ['', false], ['!! a.ts\n', false]] as const) {
  test(`status ${JSON.stringify(status)} ${opens ? 'opens' : 'does not open'} the pane`, async ($, on) => {
    let opened = 0
    on('ui.open', () => {
      opened++
      return { value: { isPlaced: true } }
    })
    on('process.run', (_, e) => ({
      value: {
        exitCode: 0,
        stdout: e.argv.includes('status') ? status : PATCH,
        stderr: '',
        isStdoutTruncated: false,
        isStderrTruncated: false,
      },
    }))
    await $.tool.call({ tool: 'mcp__toolchain__open_diff', path: '/repo/a.ts' } as never)
    expect(opened).toBe(opens ? 1 : 0)
    const ui = await $.ui.mount(PANE)
    expect(Boolean(await ui.find({ type: 'Code' }))).toBe(opens)
    await ui.unmount()
  })
}
