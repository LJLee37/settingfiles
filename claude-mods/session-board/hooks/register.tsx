import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { PaneMode, View } from '../types'
import {
  EMPTY_VIEW,
  board_rows,
  format_band,
  format_text,
  is_task_write,
  parse_leftover,
  parse_reading,
  reinjection,
  stale_reminder,
} from './board'

const PANE = 'session-board'
const PANE_TITLE = '세션 보드'
// What the dock is asked for: room for a line of Korean without crowding the chat.
const PANE_COLUMNS = 42
// Redraws "n분 전".
const TICK_MS = 60_000
// How often the wiki's remote is read; this session's own writes show at once.
const FETCH_MS = 5 * 60_000
// Under the home folder. The first one that is there is the board's source.
const WIKI = 'gitRepos/llm-wiki'
const LOCAL_WIKI = '.claude/local-wiki'
// The system Python: a session's PATH may put another one first.
const PYTHON = '/usr/bin/python3'
// Tools that change something. A read-only Bash call does not count.
const WORK_TOOLS = new Set(['Edit', 'Write', 'NotebookEdit', 'Agent', 'Workflow'])
const USAGE =
  '사용법: /board | /board show\n보드는 작업 파일(work/)을 비춥니다. 고치는 것은 scripts/work.py 로 하니 Claude 에게 말씀하세요.'

const viewAtom = atom({ plugin: 'session-board', key: 'view' } as const, EMPTY_VIEW, {
  shape: 'view-2',
})
const tickAtom = atom({ plugin: 'session-board', key: 'tickedAt' } as const, 0)
const modeAtom = atom({ plugin: 'session-board', key: 'paneMode' } as const, 'auto' as PaneMode)

// Every hook that wraps someone else's event ends in `.catch(next)`: a fault in
// the board replays what `next` settled to, so it never costs a tool or a prompt.

// Module state; a reload starts it over, which only delays one reminder.
let isLive = false
let didWork = false
let didWrite = false
let needsReinject = false
let isOpening = false
let fetchedAt = 0

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // Headless runs (the SDK, `claude -p`) get no command and no nudges.
    if (e.isInteractive) {
      isLive = true
      await $.command.register({
        name: 'board',
        description: "Show this session's tasks",
        argumentHint: '[show]',
      })
      await tick($)
      $.clock.every(TICK_MS, () => void tick($))
    }

    return next(e)
  })

  // Counts work, reads the tasks again after a write, and hands them back after
  // a compaction or a resume, in the middle of a turn too.
  on('tool.call', async ($, e, next) => {
    if (!isLive || e.agentId !== undefined) {
      return next(e)
    }

    const ran = await next(e)

    if (e.tool === 'Bash' && is_task_write((e as { command?: unknown }).command)) {
      didWrite = true
      await sync_session($)
      await read_tasks($, false)
      await update($, viewAtom, view => ({ ...view, staleTurns: 0 }))
    } else if (WORK_TOOLS.has(e.tool) || (e.tool === 'Bash' && ran.isReadOnly !== true)) {
      didWork = true
    }

    if (needsReinject && ran.deny === undefined) {
      const reminder = await take_reinjection($)

      if (reminder !== undefined) {
        return { ...ran, context: [...(ran.context ?? []), reminder] }
      }
    }

    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (isLive && e.agentId === undefined) {
      const isStale = didWork && !didWrite
      didWork = false
      didWrite = false

      if (isStale) {
        await update($, viewAtom, view => ({ ...view, staleTurns: view.staleTurns + 1 }))
      }
    }

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (!isLive || e.isMeta === true || e.command !== undefined) {
      return next(e)
    }

    const view = await sync_session($)
    const reminder = (await take_reinjection($)) ?? stale_reminder(view)

    return reminder === undefined
      ? next(e)
      : next({ ...e, context: [...(e.context ?? []), reminder] })
  }).catch(($, e, next) => next(e))

  on('session.compact', async ($, e, next) => {
    const compacted = await next(e)

    if (isLive && e.agentId === undefined && e.trigger !== 'precompute' && compacted.messages !== undefined) {
      needsReinject = true
    }

    return compacted
  }).catch(($, e, next) => next(e))

  // A /clear or an in-process resume goes on under another session id with no
  // session.start, so the view is dropped here and read again by id.
  on('session.end', async ($, e, next) => {
    if (isLive && (e.reason === 'clear' || e.reason === 'resume')) {
      didWork = false
      didWrite = false
      needsReinject = false
      await update($, viewAtom, () => EMPTY_VIEW)
      await update($, modeAtom, () => 'auto' as PaneMode)
    }

    return next(e)
  })

  on('command.run', { command: 'board' }, async ($, e) => {
    const verb = e.args.trim()

    if (verb === '') {
      await update($, modeAtom, () => 'asked' as PaneMode)
      const opened = await $.ui.open({ id: PANE, title: PANE_TITLE, columns: PANE_COLUMNS })
      $.ui.invalidate('ui.render')

      return { text: opened.isPlaced ? '세션 보드를 열었습니다.' : await whole_text($) }
    }

    return { text: verb === 'show' ? await whole_text($) : USAGE }
  })

  on('ui.close', { id: PANE }, async ($, e, next) => {
    const closed = await next(e)

    if (e.origin.kind === 'person') {
      await update($, modeAtom, () => 'closed' as PaneMode)
    }

    $.ui.invalidate('ui.render')

    return closed
  }).catch(($, e, next) => next(e))

  // Takes the band only while the pane is not on screen, and opens the pane where
  // it would be a sidebar. Width changes re-run this, so a terminal that widens
  // gets the pane back.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (!isLive || e.props.hasSurvey) {
      return next(e)
    }

    const pane = (await $.ui.panes()).find(one => one.id === PANE)
    const mode = await read($, modeAtom)

    if (pane === undefined && mode === 'auto' && e.viewport?.isFullscreen === true) {
      void open_unasked($)
    }

    if (pane?.isPlaced === true && pane.isShown) {
      return next(e)
    }

    const view = await read($, viewAtom)
    const { Text } = $.ui.resolve(e)
    const now = Math.max(await read($, tickAtom), view.readAt)

    return <Text wrap="truncate-end">{format_band(view, now)}</Text>
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    // Too narrow to dock: the person asked for the right side, so an unasked pane
    // gives way to the band instead of sitting above the prompt.
    if (e.props.placement === 'inline' && (await read($, modeAtom)) === 'auto') {
      void $.ui.close({ id: PANE })
    }

    const view = await read($, viewAtom)
    const now = Math.max(await read($, tickAtom), view.readAt)
    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {board_rows(view, now).map(row => (
          <Text
            bold={row.tone === 'head'}
            dimColor={row.tone === 'dim'}
            color={row.tone === 'warn' ? 'warning' : undefined}
          >
            {row.text}
          </Text>
        ))}
      </Box>
    )
  })
}

async function take_reinjection($: EngineInterface): Promise<string | undefined> {
  if (!needsReinject) {
    return undefined
  }

  needsReinject = false

  return reinjection(await sync_session($), await $.clock.now())
}

async function whole_text($: EngineInterface): Promise<string> {
  return format_text(await sync_session($), await $.clock.now())
}

async function open_unasked($: EngineInterface) {
  if (isOpening) {
    return
  }

  isOpening = true

  try {
    await $.ui.open({ id: PANE, title: PANE_TITLE, columns: PANE_COLUMNS })
    $.ui.invalidate('ui.render')
  } finally {
    isOpening = false
  }
}

async function tick($: EngineInterface) {
  const before = fetchedAt
  await sync_session($)
  const now = await $.clock.now()

  if (fetchedAt === before && now - fetchedAt >= FETCH_MS) {
    await read_tasks($, true)
  }

  await update($, tickAtom, () => now)
}

// Brings the view to the current session: a new process, a /clear or a resume.
async function sync_session($: EngineInterface): Promise<View> {
  const sessionId = await $.session.id()
  const view: View = await read($, viewAtom)

  if (view.sessionId === sessionId) {
    return view
  }

  const source = await find_source($)
  const leftover = await read_leftover($, sessionId)
  await update($, viewAtom, () => ({ ...EMPTY_VIEW, ...source, sessionId, leftover }))
  await read_tasks($, true)
  needsReinject = true

  return read($, viewAtom)
}

async function find_source($: EngineInterface): Promise<Pick<View, 'root' | 'isWiki'>> {
  const home = await $.env.get('HOME')

  for (const folder of home === undefined ? [] : [WIKI, LOCAL_WIKI]) {
    const root = `${home}/${folder}`

    if (await $.fs.exists(`${root}/scripts/work.py`)) {
      return { root, isWiki: folder === WIKI }
    }
  }

  return { root: '', isWiki: false }
}

// Reads the tasks through the folder's own script. For the wiki that is the
// fetched remote, so the working tree other sessions share is left alone. A
// failure keeps the last reading and says so.
async function read_tasks($: EngineInterface, isFetching: boolean) {
  const { root, sessionId } = await read($, viewAtom)

  if (root === '') {
    return
  }

  const now = await $.clock.now()

  if (isFetching) {
    fetchedAt = now
  }

  const argv = [PYTHON, `${root}/scripts/work.py`, 'board', '--session', sessionId, ...(isFetching ? ['--fetch'] : [])]

  try {
    const ran = await $.process.run(argv)
    const reading = ran.exitCode === 0 ? parse_reading(ran.stdout) : null

    if (reading === null) {
      throw new Error(`exit ${ran.exitCode}: ${ran.stderr.trim()}`)
    }

    await update($, viewAtom, view => ({
      ...view,
      tasks: reading.tasks,
      isFetched: isFetching ? reading.isFetched : view.isFetched,
      readAt: reading.isFetched || view.readAt === 0 ? now : view.readAt,
      leftover: reading.tasks.some(task => task.sessions.includes(sessionId)) ? [] : view.leftover,
    }))
  } catch (error) {
    $.ui.log(`session-board: work.py board failed: ${String(error)}`, { to: 'debug' })
    await update($, viewAtom, view => ({ ...view, isFetched: false }))
  }
}

async function read_leftover($: EngineInterface, sessionId: string): Promise<string[]> {
  const path = `${(await $.env.get('HOME')) ?? ''}/.claude/session-boards/${sessionId}.json`

  return (await $.fs.exists(path)) ? parse_leftover(await $.fs.read(path)) : []
}
