import type { ClientModule } from 'claude-code'

import { CREAM, GRADIENT, TEXT_DIM, gradientAt } from './palette'

type SpinnerProps = { label: string }
type SpinnerState = { tick: number; startedAt: number }

// Claude's signature asterisk blooming open and closed, then the label with a
// warm highlight band sweeping across it.
const SPARKLE = ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢'] as const
const FRAME_MS = 90
const BAND_WIDTH = 3

const formatElapsed = (ms: number): string => {
  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) {
    return `${seconds}s`
  }

  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

const AgySpinner: ClientModule<SpinnerProps, SpinnerState> = (props, surface) => {
  const { Box, Text } = surface.elements
  const state = surface.state

  if (state === undefined) {
    // Start the frame clock once; the instance keeps it across redraws.
    surface.every(FRAME_MS, () => {
      const current = surface.state
      if (current !== undefined && surface.isWindowFocused) {
        surface.setState({ ...current, tick: current.tick + 1 })
      }
    })
    surface.setState({ tick: 0, startedAt: Date.now() })
  }

  const tick = surface.isMotionReduced ? 0 : (state?.tick ?? 0)
  const label = props.label
  // The band travels past both ends so the sweep fades in and out.
  const sweep = label.length + BAND_WIDTH * 2
  const bandCenter = (tick % sweep) - BAND_WIDTH

  const letters = Array.from(label).map((char, index) => {
    const isLit = Math.abs(index - bandCenter) <= 1
    const isNear = Math.abs(index - bandCenter) <= BAND_WIDTH

    return (
      <Text key={`c${index}`} color={isLit ? CREAM :isNear ? gradientAt(index, label.length) : TEXT_DIM} bold={isLit}>
        {char}
      </Text>
    )
  })

  const sparkle = SPARKLE[tick % SPARKLE.length] ?? SPARKLE[0]
  const sparkleColor = GRADIENT[Math.floor(tick / 2) % GRADIENT.length] ?? GRADIENT[0]
  const elapsed = state === undefined ? '0s' : formatElapsed(Date.now() - state.startedAt)

  return (
    <Box flexDirection="row">
      <Text color={sparkleColor} bold>
        {sparkle}{' '}
      </Text>
      <Text>{letters}</Text>
      <Text color={TEXT_DIM}> · {elapsed}</Text>
    </Box>
  )
}

export default AgySpinner
