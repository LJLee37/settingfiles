import { describe, expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import type { Reading, Task, View } from '../types'
import {
  EMPTY_VIEW,
  board_rows,
  format_age,
  format_band,
  format_text,
  is_task_write,
  my_tasks,
  parse_leftover,
  parse_reading,
  reinjection,
  stale_reminder,
  step_states,
} from '../hooks/board'
import { WORK_BOARD } from './work-board'

const NOW = Date.parse('2026-12-23T09:00:00Z')
const WIKI = '/home/t/gitRepos/llm-wiki'
const LOCAL = '/home/t/.claude/local-wiki'
const OLD_BOARD = '/home/t/.claude/session-boards/s1.json'
const SCRIPT = { [`${WIKI}/scripts/work.py`]: '' }
const LOCAL_SCRIPT = { [`${LOCAL}/scripts/work.py`]: '' }

function step(text: string, more: Partial<Task['steps'][number]> = {}) {
  return { done: false, text, who: '', on: '', ...more }
}

function task(more: Partial<Task> = {}): Task {
  return {
    name: '2026-12-23-보드',
    title: '보드 고치기',
    status: '진행중',
    owner: 'claude-code:ljtf:가',
    waitingOn: '',
    updated: '2026-12-23 17:50',
    sessions: ['s1'],
    actor: 'claude-code:ljtf:가',
    goal: '위키만으로 추적',
    doneWhen: '보드에만 있는 내용이 없음',
    steps: [step('설계', { done: true }), step('승인', { on: '사용자' }), step('구현'), step('적용')],
    handover: [
      { label: '지금 상태', text: '설계 끝' },
      { label: '다음 한 걸음', text: '구현' },
      { label: '작업 위치', text: '없음' },
    ],
    evidence: ['커밋 abc123'],
    ...more,
  }
}

const OTHER = task({ name: '2026-12-23-남의-일', title: '남의 일', sessions: ['s9'], actor: '', owner: '헤르메스' })

function view(tasks: Task[], more: Partial<View> = {}): View {
  return { ...EMPTY_VIEW, sessionId: 's1', root: WIKI, isWiki: true, tasks, readAt: NOW, ...more }
}

const texts = (one: View) => board_rows(one, NOW).map(row => row.text)

describe('steps', () => {
  test('with nothing claimed a running task is at its first step that waits on nothing', () => {
    expect(step_states(task())).toEqual(['done', 'waiting', 'doing', 'todo'])
  })

  test('claimed steps are the ones being done', () => {
    const steps = [step('하나'), step('둘', { who: '나' }), step('셋', { who: '다' }), step('넷', { who: '다', on: '토큰' })]

    expect(step_states(task({ steps }))).toEqual(['todo', 'doing', 'doing', 'waiting'])
  })

  test('a task that waits or has not begun is doing nothing', () => {
    expect(step_states(task({ status: '기다림', waitingOn: '사용자' }))).toEqual(['done', 'waiting', 'todo', 'todo'])
    expect(step_states(task({ status: '남음' }))).toEqual(['done', 'waiting', 'todo', 'todo'])
  })
})

describe('board_rows', () => {
  test('follows the sections of a task file, in their order', () => {
    const rows = texts(view([task(), OTHER]))
    const at = ['보드 고치기', '목표', '완료 기준', '단계', '이어받기', '근거', '다른 열린 작업 1'].map(text => rows.indexOf(text))

    expect(at.every(index => index >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(rows).toContain('진행중, 단계 1/4, 12-23 17:50')
    expect(rows).toContain('✓ 1. 설계')
    expect(rows).toContain('⏸ 2. 승인 [사용자]')
    expect(rows).toContain('▶ 3. 구현')
    expect(rows).toContain('☐ 4. 적용')
    expect(rows).toContain('다음 한 걸음: 구현')
    expect(rows.some(text => text.startsWith('작업 위치'))).toBe(false)
    expect(rows).toContain('남의 일 (진행중, 헤르메스)')
  })

  test('names who holds a step only when it is someone else', () => {
    const steps = [step('하나', { who: 'claude-code:ljtf:가' }), step('둘', { who: '헤르메스' })]
    const rows = texts(view([task({ steps })]))

    expect(rows).toContain('▶ 1. 하나')
    expect(rows).toContain('▶ 2. 둘 (헤르메스)')
  })

  test('folds finished steps beyond the last five', () => {
    const steps = [...Array.from({ length: 8 }, (_, n) => step(`끝 ${n}`, { done: true })), step('남은 것')]
    const rows = texts(view([task({ steps })]))

    expect(rows).toContain('✓ 끝난 단계 3개 접음')
    expect(rows).not.toContain('✓ 3. 끝 2')
    expect(rows).toContain('✓ 4. 끝 3')
  })

  test('the local folder looks the same but for one line', () => {
    const wiki = texts(view([task(), OTHER]))
    const local = texts(view([task(), OTHER], { root: LOCAL, isWiki: false }))

    expect(local).toEqual(['⚠ 위키 연결 안 됨', ...wiki])
    expect(wiki.join()).not.toContain('연결 안 됨')
  })

  test('says when there is no folder at all, no task, or no fresh reading', () => {
    expect(texts(view([], { root: '', isWiki: false }))).toEqual(['⚠ 위키 연결 안 됨', '작업 폴더(~/.claude/local-wiki)도 없습니다.'])
    expect(texts(view([OTHER]))).toContain('이 세션이 맡은 작업이 없습니다.')
    expect(texts(view([task()], { isFetched: false, readAt: NOW - 600_000 }))).toContain('⚠ 위키를 받지 못함, 10분 전 내용')
    expect(texts(view([], { readAt: 0 }))).toContain('⚠ 작업을 아직 읽지 못함')
  })

  test('several open tasks: the running one in full, the rest by title', () => {
    const waiting = task({ name: 'b', title: '기다리는 일', status: '기다림', waitingOn: '사용자', updated: '2026-12-23 17:59' })
    const rows = texts(view([waiting, task()]))

    expect(rows[0]).toBe('보드 고치기')
    expect(rows).toContain('맡은 다른 작업 1')
    expect(rows).toContain('기다리는 일 (기다림 [사용자], 단계 1/4)')
  })

  test('a closed task stays in sight until the session has an open one', () => {
    const closed = task({ name: 'c', title: '끝난 일', status: '완료' })

    expect(my_tasks(view([closed])).map(one => one.title)).toEqual(['끝난 일'])
    expect(my_tasks(view([closed, task()])).map(one => one.title)).toEqual(['보드 고치기'])
  })
})

test('the band is one line with the running step and the counts', () => {
  expect(format_band(view([task()]), NOW)).toBe('🎯 보드 고치기 │ ▶ 구현 │ ⏸ 1 │ ☐ 1 │ ✓ 1 │ 방금 확인')
  expect(format_band(view([], { isWiki: false }), NOW)).toBe('⚠ 위키 연결 안 됨 │ 맡은 작업 없음 │ 방금 확인')
  expect(format_band(view([task()], { staleTurns: 2 }), NOW)).toContain('⚠ 2턴째 미갱신')
})

test('only calls that write a task count as a write', () => {
  for (const verb of ['new', 'take', 'claim', 'add', 'step', 'note', 'wait', 'done', 'drop', 'release']) {
    expect(is_task_write(`cd ~/w && python3 scripts/work.py ${verb} x --as y`)).toBe(true)
  }

  expect(is_task_write('w=~/x/scripts/work.py\npython3 $w step 보드 2 --as y')).toBe(true)

  for (const command of ['python3 scripts/work.py list', 'python3 scripts/work.py show new', 'cat scripts/work.py', undefined]) {
    expect(is_task_write(command)).toBe(false)
  }
})

test('reminders: at once without a task, after two turns with one, never without a folder', () => {
  expect(stale_reminder(view([OTHER], { staleTurns: 1 }))).toContain(`${WIKI}/scripts/work.py list`)
  expect(stale_reminder(view([task()], { staleTurns: 1 }))).toBeUndefined()
  expect(stale_reminder(view([task()], { staleTurns: 2 }))).toContain('2턴째')
  expect(stale_reminder(view([], { root: '', staleTurns: 9 }))).toBeUndefined()
})

test('an old board hands over its open items only', () => {
  const old = JSON.stringify({ version: 1, items: [{ text: '남은 것', state: 'todo' }, { text: '끝난 것', state: 'done' }] })

  expect(parse_leftover(old)).toEqual(['남은 것'])
  expect(parse_leftover('not json')).toEqual([])
  expect(reinjection(view([], { leftover: ['남은 것'] }), NOW)).toContain('- 남은 것')
  expect(reinjection(view([OTHER]), NOW)).toBeUndefined()
})

test('ages and readings', () => {
  expect([0, 5 * 60_000, 3 * 3_600_000, 50 * 3_600_000].map(format_age)).toEqual(['방금', '5분 전', '3시간 전', '2일 전'])
  expect(parse_reading('not json')).toBeNull()
  expect(parse_reading('{"version":2,"tasks":[]}')).toBeNull()
})

test('reads the output of the real script', () => {
  const reading = parse_reading(JSON.stringify(WORK_BOARD))
  const one = reading?.tasks[0]

  expect(Object.keys(one ?? {}).sort()).toEqual(Object.keys(task()).sort())
  expect(Object.keys(one?.steps[0] ?? {}).sort()).toEqual(['done', 'on', 'text', 'who'])
  expect(one?.handover.map(line => line.label)).toEqual(['지금 상태', '다음 한 걸음', '작업 위치', '조심할 것'])
  expect(format_text(view(reading?.tasks ?? [], { sessionId: one?.sessions[0] ?? '' }), NOW)).toContain(one?.title)
})

// The world beneath the mod: a session id, files held in memory, the script's
// answer and a pane list the test sets. Records what the mod did.
function stage(
  on: On,
  { files = SCRIPT, tasks = [task(), OTHER], panes = { value: [] as unknown[] }, exitCode = 0, isFetched = true, id = { value: 's1' } } = {} as {
    files?: Record<string, string>
    tasks?: Task[]
    panes?: { value: unknown[] }
    exitCode?: number
    isFetched?: boolean
    id?: { value: string }
  },
) {
  const clock = mock.clock(on, { now: NOW })
  mock.env(on, { HOME: '/home/t' })
  const seen = {
    clock,
    tasks,
    exitCode,
    tools: [] as string[],
    commands: [] as string[],
    opened: 0,
    closed: 0,
    contexts: [] as string[][],
    runs: [] as string[][],
    writes: [] as string[],
  }

  on('process.run', ($, e) => {
    seen.runs.push([...e.argv])
    const reading: Reading = { version: 1, isLocal: false, isFetched, tasks: seen.tasks }

    return { value: { exitCode: seen.exitCode, stdout: JSON.stringify(reading), stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: id.value }))
  on('session.end', () => ({}) as never)
  on('tool.register', ($, e) => {
    seen.tools.push(e.name)
    return { value: { tool: e.name } }
  })
  on('command.register', ($, e) => {
    seen.commands.push(e.name)
    return { value: { command: e.name } }
  })
  on('fs.exists', ($, e) => ({ value: e.path in files }))
  on('fs.read', ($, e) => ({ value: files[e.path] ?? '' }))
  on('fs.write', ($, e) => {
    seen.writes.push(e.path)
    return { value: undefined }
  })
  on('ui.panes', () => ({ value: panes.value as never }))
  on('ui.open', () => {
    seen.opened += 1
    return { value: { isPlaced: true } }
  })
  on('ui.close', () => {
    seen.closed += 1
    return { value: undefined }
  })
  on('ui.invalidate', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('tool.call', () => ({ result: {} }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  on('prompt.submit', ($, e) => {
    seen.contexts.push([...(e.context ?? [])])
    return { text: e.text }
  })

  return seen
}

const ORIGIN = { kind: 'composer' } as const
const PRESENTATION = { isFullscreen: true, columns: 200 }

function prompt(text: string) {
  return { text, wait: true, origin: ORIGIN } as never
}

function command(args: string) {
  return { command: 'board', args, origin: ORIGIN, presentation: PRESENTATION } as const
}

const INTERACTIVE = { cwd: '/', surface: 'terminal', isInteractive: true } as const
const SHOWN_PANE = { id: 'session-board', title: '세션 보드', isShown: true, isFocused: false, isPlaced: true }

const BAND = {
  plugin: 'session-board',
  component: 'AbovePrompt',
  surface: 'terminal',
  requestId: 'band',
  props: {
    hasSurvey: false,
    isWorking: false,
    maxRows: 5,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 5 },
    view: {},
  },
} as const

function pane_mount(placement: 'dock' | 'inline') {
  return {
    plugin: 'session-board',
    component: 'Pane',
    surface: 'terminal',
    requestId: 'session-board',
    props: {
      title: '세션 보드',
      isFocused: false,
      bodyColumns: 42,
      placement,
      scroll: { offset: 0, bodyRows: 40 },
      view: {},
    },
  } as const
}

const TURN = { answer: '', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as const
const EDIT = { tool: 'Edit', file_path: 'a', old_string: 'a', new_string: 'b' } as const
const BOARD_ARGV = ['/usr/bin/python3', `${WIKI}/scripts/work.py`, 'board', '--session', 's1']

function bash(command: string) {
  return { tool: 'Bash', command } as never
}

test('a headless session gets no command and runs nothing', async ($, on) => {
  const seen = stage(on)

  await $.session.start({ cwd: '/', surface: null, isInteractive: false })

  expect(seen.commands).toEqual([])
  expect(seen.runs).toEqual([])
})

test('the board has no tool of its own and writes no file', async ($, on) => {
  const seen = stage(on)

  await $.session.start(INTERACTIVE)
  await $.tool.call(EDIT)
  await $.turn.complete(TURN)
  await $.tool.call(bash('python3 scripts/work.py step 보드 3 --as x'))
  await $.prompt.submit(prompt('다음'))

  expect(seen.tools).toEqual([])
  expect(seen.writes).toEqual([])
})

test('it asks the wiki script with the session id, fetching at the start', async ($, on) => {
  const seen = stage(on)

  await $.session.start(INTERACTIVE)

  expect(seen.runs).toEqual([[...BOARD_ARGV, '--fetch']])
})

test('the wiki comes first, the local folder only without it', async ($, on) => {
  const seen = stage(on, { files: { ...LOCAL_SCRIPT, ...SCRIPT } })

  await $.session.start(INTERACTIVE)

  expect(seen.runs[0]?.[1]).toBe(`${WIKI}/scripts/work.py`)
  expect((await $.command.run(command('show'))).text).not.toContain('연결 안 됨')
})

test('without the wiki the local folder is read the same way, with one line saying so', async ($, on) => {
  const seen = stage(on, { files: LOCAL_SCRIPT })

  await $.session.start(INTERACTIVE)
  const shown = (await $.command.run(command('show'))).text ?? ''

  expect(seen.runs[0]?.[1]).toBe(`${LOCAL}/scripts/work.py`)
  expect(shown.split('\n')[0]).toBe('⚠ 위키 연결 안 됨')
  expect(shown).toContain('▶ 3. 구현')
})

test('a write shows at once, without a fetch, and clears the count', async ($, on) => {
  const seen = stage(on)

  await $.session.start(INTERACTIVE)
  await $.prompt.submit(prompt('시작'))

  for (let n = 0; n < 2; n += 1) {
    await $.tool.call(EDIT)
    await $.turn.complete(TURN)
  }

  await $.prompt.submit(prompt('다음'))
  expect(seen.contexts.at(-1)?.[0]).toContain('2턴째')

  seen.tasks = [task({ title: '바뀐 제목' })]
  await $.tool.call(bash('python3 scripts/work.py note 보드 "메모" --as x'))
  await $.turn.complete(TURN)
  expect(seen.runs.at(-1)).toEqual(BOARD_ARGV)

  await $.prompt.submit(prompt('또'))
  expect(seen.contexts.at(-1)).toEqual([])
  expect((await $.command.run(command('show'))).text).toContain('바뀐 제목')
})

test('a turn that only read things does not count', async ($, on) => {
  const seen = stage(on, { tasks: [] })

  await $.session.start(INTERACTIVE)
  await $.tool.call({ tool: 'Read', file_path: 'a' })
  await $.turn.complete(TURN)
  await $.prompt.submit(prompt('다음'))

  expect(seen.contexts.at(-1)).toEqual([])
})

test('a resumed session gets its task back, and Claude reads it once', async ($, on) => {
  const seen = stage(on)

  await $.session.start(INTERACTIVE)
  await $.prompt.submit(prompt('이어서'))
  await $.prompt.submit(prompt('또'))

  expect(seen.contexts[0]?.[0]).toContain('보드 고치기')
  expect(seen.contexts[1]).toEqual([])
})

test('items left on an old board are handed over until the session has a task', async ($, on) => {
  const old = JSON.stringify({ version: 1, items: [{ text: '옮길 것', state: 'todo' }] })
  const seen = stage(on, { files: { ...SCRIPT, [OLD_BOARD]: old }, tasks: [OTHER] })

  await $.session.start(INTERACTIVE)
  await $.prompt.submit(prompt('이어서'))
  expect(seen.contexts[0]?.[0]).toContain('- 옮길 것')
  expect((await $.command.run(command('show'))).text).toContain('옛 보드에 남은 항목 1개')

  seen.tasks = [task()]
  await $.tool.call(bash('python3 scripts/work.py take 보드 --as x'))
  expect((await $.command.run(command('show'))).text).not.toContain('옛 보드')
})

test('a script that fails costs nothing but the freshness', async ($, on) => {
  const seen = stage(on)

  await $.session.start(INTERACTIVE)
  seen.exitCode = 1
  const ran = await $.tool.call(bash('python3 scripts/work.py step 보드 3 --as x'))
  const shown = (await $.command.run(command('show'))).text

  expect(ran.deny).toBeUndefined()
  expect(shown).toContain('보드 고치기')
  expect(shown).toContain('위키를 받지 못함')
})

test('another session id brings that session\'s task', async ($, on) => {
  const id = { value: 's1' }
  stage(on, { id })

  await $.session.start(INTERACTIVE)
  id.value = 's9'

  expect((await $.command.run(command('show'))).text?.split('\n')[0]).toBe('남의 일')
})

test('/board with anything else says how tasks are changed', async ($, on) => {
  stage(on)

  await $.session.start(INTERACTIVE)

  expect((await $.command.run(command('add 할 일'))).text).toContain('work.py')
})

test('the band shows while the pane is off screen and yields while it is up', async ($, on) => {
  const panes = { value: [] as unknown[] }
  stage(on, { panes })
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(INTERACTIVE)

  const closed = await $.ui.mount({ ...BAND, viewport: { columns: 100, rows: 40, isFullscreen: false } })
  expect((await closed.find({ type: 'Text' }))?.text).toContain('🎯 보드 고치기')
  await closed.unmount()

  panes.value = [SHOWN_PANE]

  const open = await $.ui.mount({ ...BAND, viewport: { columns: 200, rows: 40, isFullscreen: true } })
  expect((await open.find({ type: 'Text' }))?.text).toBe('engine')
  await open.unmount()
})

test('the pane opens by itself only where it would be a sidebar', async ($, on) => {
  const seen = stage(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(INTERACTIVE)

  const main = await $.ui.mount({ ...BAND, viewport: { columns: 200, rows: 40, isFullscreen: false } })
  await main.unmount()
  expect(seen.opened).toBe(0)

  const full = await $.ui.mount({ ...BAND, viewport: { columns: 200, rows: 40, isFullscreen: true } })
  await full.unmount()
  expect(seen.opened).toBe(1)
})

test('an unasked pane seated above the prompt closes itself, an asked one stays', async ($, on) => {
  const seen = stage(on)

  await $.session.start(INTERACTIVE)

  const unasked = await $.ui.mount(pane_mount('inline'))
  await unasked.unmount()
  expect(seen.closed).toBe(1)

  await $.command.run(command(''))

  const asked = await $.ui.mount(pane_mount('inline'))
  await asked.unmount()
  expect(seen.closed).toBe(1)
})

test('the pane draws the task', async ($, on) => {
  stage(on)

  await $.session.start(INTERACTIVE)

  const ui = await $.ui.mount(pane_mount('dock'))
  expect((await ui.find({ type: 'Text', text: /승인/ }))?.text).toBe('⏸ 2. 승인 [사용자]')
  await ui.unmount()
})
