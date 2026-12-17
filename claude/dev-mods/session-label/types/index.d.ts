export type SessionLabel = { name: string; color: string; icon: string }

declare module 'claude-code' {
  interface PluginState {
    'session-label': { label: SessionLabel; isEditing: boolean }
  }
}
