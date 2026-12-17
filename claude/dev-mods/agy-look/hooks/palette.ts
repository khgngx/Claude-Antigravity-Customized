// Shared colors for the terminal drawings, drawn from Claude's own identity:
// a warm terracotta orange as the one accent, cream for highlights, and warm
// charcoal for chrome. The gradient stays inside the orange family so the
// "alive" parts (spinner, wordmark) glow rather than rainbow.

export const GRADIENT = ['#c15f3c', '#d97757', '#e38c68', '#eba27f', '#f2b896'] as const

export const ACCENT = '#d97757'
export const ACCENT_DEEP = '#c15f3c'
export const CREAM = '#f5e9dc'
export const TEXT_DIM = '#9a8f86'
export const SUCCESS = '#7fa66a'
export const BAR_ACCENT_BG = '#d97757'
export const BAR_ACCENT_FG = '#1f1b18'
export const BAR_BG = '#2a2420'
export const BAR_FG = '#d9cfc5'

/** Color for position `index` of `length` along the gradient. */
export const gradientAt = (index: number, length: number): string => {
  if (length <= 1) {
    return GRADIENT[0]
  }
  const step = Math.round((index / (length - 1)) * (GRADIENT.length - 1))

  return GRADIENT[Math.min(GRADIENT.length - 1, Math.max(0, step))] ?? GRADIENT[0]
}
