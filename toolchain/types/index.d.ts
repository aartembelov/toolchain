export type FileDiff = { path: string; patch: string; note: string }

declare module 'claude-code' {
  interface PluginState {
    toolchain: { diff: Shaped<FileDiff | null> }
  }
}
