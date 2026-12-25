import { expect, test } from 'claude-code/testing'

import type { PromptAutocompleteInput, PromptAutocompleteResult } from 'claude-code'

import { parse, suggest } from './suggest'

const complete = (text: string) => {
  const token = /\S*$/.exec(text)![0]
  const req = parse(text, text.length - token.length, token)
  return req && suggest(req, ['src/draft.ts'], ['src/draft.ts', 'src/Card.tsx']).map(r => r.text)
}

test('completes modes and files for /open only', () => {
  expect(complete('/open')).toEqual(['/open diff ', '/open code ', '/open reveal '])
  expect(complete('/toolchain:open')?.[0]).toBe('/toolchain:open diff ')
  expect(complete('/open d')).toEqual(['diff ', 'src/draft.ts', 'src/Card.tsx'])
  expect(complete('/open diff src')).toEqual(['src/draft.ts'])
  expect(complete('/open code card')).toEqual(['src/Card.tsx'])
  expect(complete('/openspec')).toBe(null)
  expect(complete('/open the design doc')).toBe(null)
  expect(complete('please /open d')).toBe(null)
})

test('the prompt offers files from git', async ($, on) => {
  on('prompt.autocomplete', () => ({ suggestions: [] }))
  on('process.run', () => ({
    value: {
      exitCode: 0,
      stdout: 'src/a.ts\0',
      stderr: '',
      isStdoutTruncated: false,
      isStderrTruncated: false,
    },
  }))
  const text = '/open diff a'
  // The test kit raises this event, but its types leave it out.
  const prompt = $.prompt as unknown as {
    autocomplete: (e: PromptAutocompleteInput) => Promise<PromptAutocompleteResult>
  }
  const { suggestions } = await prompt.autocomplete({ text, cursor: 12, token: 'a', start: 11 })
  expect(suggestions.map(s => s.text)).toEqual(['src/a.ts'])
})
