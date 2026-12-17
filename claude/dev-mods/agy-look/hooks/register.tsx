import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { ACCENT, BAR_ACCENT_BG, BAR_ACCENT_FG, BAR_BG, BAR_FG, TEXT_DIM } from './palette'

// Desktop / mobile: warm paper by day, warm charcoal by night, one terracotta
// accent (the terminal ignores themes, so its look lives in the hooks below).
const { theme, problems } = makeColors({
  label: 'Claude warm',
  roles: { accent: '#d97757', danger: '#c8463d', success: '#5f8a4e', warning: '#c98a1b', pro: '#8a6bb8' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#f2ece3',
        'surface-1': '#f7f2ea',
        'surface-2': '#fbf8f3',
        'text-primary': '#211c18',
        'text-secondary': '#4a413a',
        'text-muted': '#665b52',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#1c1916',
        'surface-1': '#23201c',
        'surface-2': '#2a2622',
        'surface-3': '#302b26',
        'text-primary': '#f1ebe3',
        'text-secondary': '#cfc6bb',
        'text-muted': '#aba196',
      },
    },
  },
})

const LOOK: ThemeSetArgs = { colors: theme }

// What the spinner says, by what the turn is doing: short agent-style verbs.
const MODE_LABELS = {
  requesting: 'Working',
  thinking: 'Thinking',
  responding: 'Generating',
  'tool-input': 'Planning',
  'tool-use': 'Running',
} as const

const formatDuration = (ms: number): string => {
  const seconds = Math.max(0, Math.round(ms / 1000))
  if (seconds < 60) {
    return `${seconds}s`
  }

  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

const lastSegment = (path: string): string => path.split('/').filter(Boolean).pop() ?? path

export const register: Register = on => {
  // Module variables reset on reload; the next Welcome draw / session.start refills them.
  let model = ''
  let folder = ''

  on('session.start', async ($, e, next) => {
    folder = lastSegment(await $.session.cwd())

    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) {
      $.ui.log(unpainted)
    }
    await $.theme.set(LOOK)

    return next(e)
  })

  // Spinner: sparkle + shimmering label. Claude's own override messages
  // (e.g. compacting) are kept; only the random verb is swapped.
  on('ui.render', { component: 'Spinner' }, ($, e, next) => {
    if (e.surface !== 'terminal') {
      return next(e)
    }
    const { Box, Client } = $.ui.resolve(e)
    const label = e.props.message ?? MODE_LABELS[e.props.mode]

    return (
      <Box>
        <Client key="agy-spinner" module="./spinner.tsx" props={{ label }} />
      </Box>
    )
  })

  // End-of-turn line: Claude's asterisk in the accent, a plain verb after it.
  on('ui.render', { component: 'TurnDuration' }, ($, e, next) => {
    if (e.props.isExpanded === true || e.props.waitingFor !== undefined) {
      return next(e)
    }
    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box>
        <Text color={ACCENT}>✻ </Text>
        <Text color={TEXT_DIM}>Worked for {formatDuration(e.props.durationMs)}</Text>
      </Box>
    )
  })

  // Header: Claude's own logo, untouched. The hook only notes the model and
  // folder for the status bar.
  on('ui.render', { component: 'Welcome' }, ($, e, next) => {
    if (e.props.model !== '') {
      model = e.props.model
    }
    if (e.props.cwd !== '') {
      folder = lastSegment(e.props.cwd)
    }

    return next(e)
  })

  // Status bar: IDE-style colored segments, then any statusLine command output.
  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    const { Box, Text } = $.ui.resolve(e)
    const state = e.props.isWorking ? '● Working' : '○ Idle'
    const bar = (
      <Box key="claude-bar">
        <Text backgroundColor={BAR_ACCENT_BG} color={BAR_ACCENT_FG} bold>
          {' ✻ Claude '}
        </Text>
        <Text backgroundColor={BAR_BG} color={BAR_FG}>
          {` ⎇ ${folder || '~'} `}
        </Text>
        {model !== '' && (
          <Text backgroundColor={BAR_BG} color={BAR_FG}>
            {`│ ${model} `}
          </Text>
        )}
        <Text backgroundColor={BAR_BG} color={e.props.isWorking ? ACCENT : TEXT_DIM}>
          {`│ ${state} `}
        </Text>
      </Box>
    )

    if (e.props.text === null || e.props.maxRows < 2) {
      return bar
    }

    return (
      <Box flexDirection="column">
        {bar}
        {await next(e)}
      </Box>
    )
  })

  on('ui.render', { component: 'Placeholder' }, ($, e, next) =>
    next({ ...e, props: { ...e.props, text: 'Ask anything — @ to add context, / for commands' } }),
  )
}
