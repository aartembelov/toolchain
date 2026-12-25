// Keeps a unified diff drawable: no file header, no control characters, and at
// most `max` characters. A hunk cut short gets its header counts rewritten,
// because the renderer refuses a hunk whose counts don't match its lines.
export function toDrawable(raw: string, max: number) {
  const start = raw.search(/^@@ /m)
  if (start < 0) return { patch: '', isCut: false }
  const lines = raw
    .slice(start)
    .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '')
    .replace(/\n$/, '')
    .split('\n')

  const kept: string[] = []
  let size = 0
  let header = 0
  for (const line of lines) {
    if (size + line.length + 1 > max) break
    if (line.startsWith('@@ ')) header = kept.length
    kept.push(line)
    size += line.length + 1
  }
  const isCut = kept.length < lines.length
  if (!isCut) return { patch: kept.join('\n'), isCut }

  const body = kept.slice(header + 1)
  if (body.length === 0) return { patch: kept.slice(0, header).join('\n'), isCut }
  const count = (other: string) =>
    body.filter(l => !l.startsWith(other) && !l.startsWith('\\')).length
  kept[header] = kept[header]!.replace(
    /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/,
    (_, a, b) => `@@ -${a},${count('+')} +${b},${count('-')} @@`,
  )
  return { patch: kept.join('\n'), isCut }
}
