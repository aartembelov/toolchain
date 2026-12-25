const MODES = [
  ['diff', "Show the file's uncommitted changes in the sidebar"],
  ['code', 'Open in VS Code'],
  ['reveal', 'Reveal in Finder'],
] as const

export type Request = { prefix: string; mode: string; token: string }

// What is being completed, or null when the draft isn't an /open command or the
// cursor is past its first target word. `prefix` is set on the bare command.
export function parse(text: string, start: number, token: string): Request | null {
  if (start === 0)
    return /^\/(toolchain:)?open$/.test(token) ? { prefix: `${token} `, mode: '', token: '' } : null
  const before = /^\/(?:toolchain:)?open\s+(?:(diff|code|reveal)\s+)?$/.exec(text.slice(0, start))
  return before && { prefix: '', mode: before[1] ?? '', token }
}

export function suggest(req: Request, changed: string[], all: string[]) {
  const word = req.token.toLowerCase()
  const modes = req.mode
    ? []
    : MODES.filter(([name]) => name.startsWith(word)).map(([name, description]) => ({
        text: `${req.prefix}${name} `,
        label: `${req.prefix}${name}`,
        description,
      }))
  if (!word) return modes

  const isChanged = new Set(changed)
  const files = [...new Set(req.mode === 'diff' ? changed : [...changed, ...all])]
    .filter(path => path.toLowerCase().includes(word) && path !== req.token)
    .slice(0, 8)
    .map(path => ({
      text: path,
      ...(isChanged.has(path) && { description: 'uncommitted changes' }),
    }))
  return [...modes, ...files]
}
