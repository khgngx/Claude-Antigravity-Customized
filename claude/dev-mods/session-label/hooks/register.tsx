import type { EngineInterface, Register } from 'claude-code'

import type { SessionLabel } from '../types'

// The chip sits in the band above the prompt: the terminal has no fixed slot at
// the top of the chat, and this row stays on screen while the transcript scrolls.
const LABEL = { plugin: 'session-label', key: 'label' } as const
const EDITING = { plugin: 'session-label', key: 'isEditing' } as const

const COLORS = [
  { name: 'Cam', value: '#D97757' },
  { name: 'Đỏ', value: '#E5484D' },
  { name: 'Vàng', value: '#E2B93B' },
  { name: 'Xanh lá', value: '#30A46C' },
  { name: 'Xanh dương', value: '#3E63DD' },
  { name: 'Tím', value: '#8E4EC6' },
  { name: 'Hồng', value: '#D6409F' },
  { name: 'Xám', value: '#6F6F6F' },
] as const

const ICONS = ['●', '★', '◆', '▲', '♥', '⚑', '✎', '⚙'] as const

const MAX_NAME_LENGTH = 40

// Keeps the label with the conversation, so /resume brings it back.
async function saveLabel($: EngineInterface, label: SessionLabel) {
  await $.state.set(LABEL, label, { lasts: 'transcript' })
}

async function currentLabel($: EngineInterface): Promise<SessionLabel> {
  const { value } = await $.state.get(LABEL)
  if (value) return value
  const folder = (await $.session.cwd()).split('/').filter(Boolean).pop() ?? 'Claude'
  return { name: folder, color: COLORS[0].value, icon: ICONS[0] }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'label',
      description: 'Đặt tên cho ô nhãn của phiên: /label <tên>',
    })
    return next(e)
  })

  on('command.run', { command: 'label' }, async ($, e) => {
    const name = e.args.trim().slice(0, MAX_NAME_LENGTH)
    if (!name) {
      await $.state.set(EDITING, true)
      return { text: 'Đã mở ô sửa nhãn phía trên ô nhập.' }
    }
    await saveLabel($, { ...(await currentLabel($)), name })
    return { text: `Đã đặt tên nhãn: ${name}` }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const label = await currentLabel($)
    const { value: isEditing = false } = await $.state.get(EDITING)
    const setEditing = (value: boolean) => void $.state.set(EDITING, value)
    const apply = (change: Partial<SessionLabel>) => void saveLabel($, { ...label, ...change })

    const chip = (
      <Button key="chip" label={`${label.icon} ${label.name}`} onPress={() => setEditing(!isEditing)}>
        <Text backgroundColor={label.color} color="#FFFFFF" bold>
          {` ${label.icon} ${label.name} `}
        </Text>
      </Button>
    )

    if (!isEditing) return <Box>{chip}</Box>

    return (
      <Box flexDirection="column" gap={0}>
        <Box gap={1}>
          {chip}
          <Text dimColor>Bấm ô để đóng</Text>
        </Box>
        <Input
          key="name"
          label="Tên: "
          value={label.name}
          placeholder="Ví dụ: Review PR #80"
          submitLabel="lưu"
          autoFocus
          onSubmit={value => {
            const name = value.trim().slice(0, MAX_NAME_LENGTH)
            if (name) apply({ name })
            setEditing(false)
          }}
        />
        <Box gap={1} flexWrap="wrap">
          <Text dimColor>Màu:</Text>
          {COLORS.map(color => (
            <Button key={`color-${color.value}`} label={color.name} onPress={() => apply({ color: color.value })}>
              <Text color={color.value} bold={label.color === color.value}>
                {label.color === color.value ? `[■ ${color.name}]` : `■ ${color.name}`}
              </Text>
            </Button>
          ))}
        </Box>
        <Box gap={1} flexWrap="wrap">
          <Text dimColor>Biểu tượng:</Text>
          {ICONS.map(icon => (
            <Button key={`icon-${icon}`} label={icon} onPress={() => apply({ icon })}>
              <Text color={label.color} bold={label.icon === icon}>
                {label.icon === icon ? `[${icon}]` : ` ${icon} `}
              </Text>
            </Button>
          ))}
        </Box>
      </Box>
    )
  })
}
