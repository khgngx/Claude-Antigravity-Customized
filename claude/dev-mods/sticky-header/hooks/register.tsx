import type { Register } from 'claude-code'

import type { HeaderInfo } from './header-info'


const LOGO = [' ▐▛███▜▌ ', '▝▜█████▛▘', '  ▘▘ ▝▝  ']

export const register: Register = on => {
  // What the engine's own welcome header last showed; the plan is only known from there.
  // Kept in a module variable because render hooks may not write state.
  let seen: HeaderInfo | null = null

  on('ui.render', { component: 'Welcome' }, ($, e, next) => {
    if (e.props.isLive && e.props.model !== '') {
      const { version, model, plan, cwd } = e.props
      seen = { version, model, plan, cwd }
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }

    // Before the welcome header has reported, read what the session itself knows.
    const header: HeaderInfo = {
      version: seen?.version ?? (await $.session.version()).version,
      model: await $.session.model(),
      plan: seen?.plan ?? '',
      cwd: seen?.cwd ?? (await $.session.cwd()),
    }
    const details = header.plan === '' ? header.model : `${header.model} · ${header.plan}`
    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="row">
        <Box flexDirection="column" marginRight={2}>
          {LOGO.map(line => (
            <Text color="claude">{line}</Text>
          ))}
        </Box>
        <Box flexDirection="column">
          <Text wrap="truncate-end">
            <Text weight="bold">Claude Code</Text>
            <Text dimColor> v{header.version}</Text>
          </Text>
          <Text dimColor wrap="truncate-end">{details}</Text>
          <Text dimColor wrap="truncate-end">{header.cwd}</Text>
        </Box>
      </Box>
    )
  })
}
