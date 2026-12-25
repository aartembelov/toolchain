import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { FileDiff } from '../types'
import { toDrawable } from './patch'
import { parse, suggest } from './suggest'

const PANE = 'open-diff'
// One drawing holds 100000 characters in all.
const MAX_CHARS = 80_000

const diff = atom({ plugin: 'toolchain', key: 'diff' } as const, null as FileDiff | null, {
  shape: 'diff-1',
})

const say = (text: string) => ({ result: text })

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.tool.register({
      name: 'open_diff',
      description:
        "Show one file's uncommitted git changes (against HEAD) in a pane beside the chat. Used by the /open skill. Opens nothing when the file has no changes or is git-ignored, and says so.",
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Absolute path of the file' },
        },
        required: ['path'],
      },
      isDeferred: false,
      isReadOnly: true,
    })
    return next(e)
  })

  on('tool.run', { tool: 'mcp__toolchain__open_diff' }, async ($, e) => {
    const path = String((e as unknown as { path?: unknown }).path ?? '')
    const slash = path.lastIndexOf('/')
    const name = path.slice(slash + 1)
    if (slash < 0 || !path.startsWith('/') || !name)
      return { deny: 'path must be the absolute path of a file' }

    const git = (...args: string[]) =>
      $.process.run(['git', '--no-optional-locks', '--literal-pathspecs', ...args], {
        cwd: path.slice(0, slash) || '/',
      })

    const status = await git('status', '--porcelain', '--ignored', '--', name)
    if (status.exitCode !== 0) return { deny: `git: ${status.stderr.trim()}` }
    if (!status.stdout) return say('No uncommitted changes; pane not opened.')
    // Ignored files are often secrets (.env): never draw them.
    if (status.stdout.startsWith('!!')) return say('File is git-ignored; pane not opened.')

    const flags = ['--no-color', '--no-ext-diff', '--no-textconv']
    const isNew = status.stdout.startsWith('??')
    const ran = isNew
      ? await git('diff', ...flags, '--no-index', '--', '/dev/null', name)
      : await git('diff', ...flags, 'HEAD', '--', name)
    // --no-index exits 1 when the files differ.
    if (ran.exitCode > (isNew ? 1 : 0)) return { deny: `git: ${ran.stderr.trim()}` }

    const { patch, isCut } = toDrawable(ran.stdout, MAX_CHARS)
    const note = !patch
      ? 'No text changes to show (binary, empty, or mode change).'
      : isCut || ran.isStdoutTruncated
        ? 'Long diff: only the first part is shown.'
        : isNew
          ? 'New file, not yet tracked by git.'
          : ''
    await update($, diff, () => ({ path, patch, note }))
    const { isPlaced } = await $.ui.open({ id: PANE, title: `Diff: ${name}` })
    return say(
      [
        isPlaced
          ? 'Diff opened in the sidebar.'
          : 'Diff is ready but not visible: the terminal is too narrow. It appears once widened.',
        note,
      ]
        .filter(Boolean)
        .join(' '),
    )
  })

  // The engine asks only once a word is started, so a bare "/open " gets the hint alone.
  on('prompt.autocomplete', async ($, e, next) => {
    const below = await next(e)
    const req = parse(e.text, e.start, e.token)
    if (!req) return below

    // Outside a repo, or before its first commit, git fails and lists nothing.
    const list = async (...args: string[]) => {
      const ran = await $.process.run(['git', '--no-optional-locks', ...args])
      return ran.exitCode === 0 ? ran.stdout.split('\0').filter(Boolean) : []
    }
    const [edited, added, tracked] = req.token
      ? await Promise.all([
          list('diff', '--no-ext-diff', '--name-only', '--relative', '-z', 'HEAD'),
          list('ls-files', '-z', '--others', '--exclude-standard'),
          req.mode === 'diff' ? [] : list('ls-files', '-z'),
        ])
      : [[], [], []]
    return { suggestions: [...suggest(req, [...edited, ...added], tracked), ...below.suggestions] }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Code } = $.ui.resolve(e)
    const shown = await read($, diff)
    if (!shown) return <Text dimColor>No diff yet. Run /open diff and a file.</Text>
    return (
      <Box flexDirection="column">
        <Text bold>{shown.path}</Text>
        {shown.note && <Text dimColor>{shown.note}</Text>}
        {shown.patch && <Code format="diff" source={shown.patch} path={shown.path} />}
      </Box>
    )
  })
}
