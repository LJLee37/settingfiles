import type { Reading, Step, Task, View } from '../types'

// Pure board logic: no `$`, so the hooks module and the tests share it. Section
// names and their order are those of a task file in the wiki.

export const EMPTY_VIEW: View = {
  sessionId: '',
  root: '',
  isWiki: false,
  tasks: [],
  readAt: 0,
  isFetched: true,
  staleTurns: 0,
  leftover: [],
}

export const NO_WIKI = '⚠ 위키 연결 안 됨'

// Finished steps and other tasks the pane lists before it folds the rest.
const DONE_LIMIT = 5
const OTHER_LIMIT = 8
// Working turns without a write before Claude is reminded: a session without a
// task may have forgotten to make one, a session with one may have no news.
const REMIND_NO_TASK_AFTER = 1
const REMIND_AFTER = 2
const STATUS_ORDER = ['진행중', '기다림', '남음', '완료', '그만둠']
const WRITES = /\bwork\.py\b[\s\S]*?\s(?:new|take|claim|add|step|note|wait|done|drop|release)\s/

export type Tone = 'head' | 'body' | 'dim' | 'warn'
export type Row = { text: string; tone: Tone }
export type StepState = 'doing' | 'waiting' | 'todo' | 'done'

const MARK: Record<StepState, string> = { doing: '▶', waiting: '⏸', todo: '☐', done: '✓' }

// A Bash call that writes a task through the script, not one that only reads.
export function is_task_write(command: unknown): boolean {
  return typeof command === 'string' && WRITES.test(command)
}

export function parse_reading(text: string): Reading | null {
  try {
    const parsed = JSON.parse(text) as Partial<Reading> | null

    return parsed?.version === 1 && Array.isArray(parsed.tasks) ? (parsed as Reading) : null
  } catch {
    return null
  }
}

// The open items of a board file from before 0.3.0.
export function parse_leftover(text: string): string[] {
  try {
    const parsed = JSON.parse(text) as { items?: { text?: unknown; state?: unknown }[] } | null
    const items = Array.isArray(parsed?.items) ? parsed.items : []

    return items.filter(item => item.state !== 'done' && typeof item.text === 'string').map(item => String(item.text))
  } catch {
    return []
  }
}

function is_open(task: Task): boolean {
  return task.status !== '완료' && task.status !== '그만둠'
}

function by_status(a: Task, b: Task): number {
  return STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || b.updated.localeCompare(a.updated)
}

// This session's open tasks, or the one it closed last when none is open.
export function my_tasks(view: View): Task[] {
  const mine = view.tasks.filter(task => task.sessions.includes(view.sessionId)).sort(by_status)
  const open = mine.filter(is_open)

  return open.length > 0 ? open : mine.sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 1)
}

function other_tasks(view: View): Task[] {
  return view.tasks.filter(task => is_open(task) && !task.sessions.includes(view.sessionId)).sort(by_status)
}

// A claimed step is being done. Where none is claimed, a running task is at its
// first step that waits on nothing.
export function step_states(task: Task): StepState[] {
  const isRunning = task.status === '진행중'
  const isClaimed = task.steps.some(step => !step.done && step.who !== '' && step.on === '')
  const next = isRunning && !isClaimed ? task.steps.findIndex(step => !step.done && step.on === '') : -1

  return task.steps.map((step, index) => {
    if (step.done) {
      return 'done'
    }

    if (step.on !== '') {
      return 'waiting'
    }

    return index === next || (isRunning && step.who !== '') ? 'doing' : 'todo'
  })
}

export function format_age(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000)

  if (minutes < 1) {
    return '방금'
  }

  if (minutes < 60) {
    return `${minutes}분 전`
  }

  const hours = Math.floor(minutes / 60)

  return hours < 24 ? `${hours}시간 전` : `${Math.floor(hours / 24)}일 전`
}

function format_status(task: Task): string {
  const done = task.steps.filter(step => step.done).length
  const waiting = task.waitingOn === '' ? '' : ` [${task.waitingOn}]`

  return `${task.status}${waiting}, 단계 ${done}/${task.steps.length}`
}

function format_step(task: Task, step: Step, index: number, state: StepState): string {
  const on = step.on === '' ? '' : ` [${step.on}]`
  const who = step.who === '' || step.who === task.actor ? '' : ` (${step.who})`

  return `${MARK[state]} ${index + 1}. ${step.text}${on}${who}`
}

function format_freshness(view: View, now: number): Row {
  if (view.readAt === 0) {
    return { text: '⚠ 작업을 아직 읽지 못함', tone: 'warn' }
  }

  const age = format_age(now - view.readAt)

  return view.isFetched
    ? { text: `${age} 확인`, tone: 'dim' }
    : { text: `⚠ 위키를 받지 못함, ${age} 내용`, tone: 'warn' }
}

function section(name: string, lines: Row[]): Row[] {
  return lines.length === 0 ? [] : [{ text: name, tone: 'head' }, ...lines]
}

function task_rows(task: Task): Row[] {
  const states = step_states(task)
  const isFolded = (index: number) =>
    states[index] === 'done' && states.slice(index + 1).filter(state => state === 'done').length >= DONE_LIMIT
  const folded = states.filter((_, index) => isFolded(index)).length
  const steps = task.steps.flatMap((step, index): Row[] => {
    const state = states[index] ?? 'todo'

    return isFolded(index) ? [] : [{ text: format_step(task, step, index, state), tone: state === 'done' ? 'dim' : 'body' }]
  })

  if (folded > 0) {
    steps.unshift({ text: `✓ 끝난 단계 ${folded}개 접음`, tone: 'dim' })
  }

  const handover = task.handover.filter(line => line.text !== '' && line.text !== '없음')

  return [
    { text: task.title, tone: 'head' },
    { text: `${format_status(task)}, ${task.updated.slice(5)}`, tone: 'dim' },
    ...section('목표', [{ text: task.goal, tone: 'body' }]),
    ...section('완료 기준', [{ text: task.doneWhen, tone: 'body' }]),
    ...section('단계', steps),
    ...section('이어받기', is_open(task) ? handover.map(line => ({ text: `${line.label}: ${line.text}`, tone: 'body' as const })) : []),
    ...section('근거', task.evidence.slice(-DONE_LIMIT).map(text => ({ text, tone: 'dim' as const }))),
  ]
}

// The pane's rows: this session's task in full, its other tasks and everyone
// else's by title.
export function board_rows(view: View, now: number): Row[] {
  const rows: Row[] = view.isWiki ? [] : [{ text: NO_WIKI, tone: 'warn' }]

  if (view.root === '') {
    return [...rows, { text: '작업 폴더(~/.claude/local-wiki)도 없습니다.', tone: 'dim' }]
  }

  const [first, ...rest] = my_tasks(view)
  const others = other_tasks(view)
  const list = (name: string, tasks: Task[], format: (task: Task) => string) =>
    section(`${name} ${tasks.length}`, [
      ...tasks.slice(0, OTHER_LIMIT).map(task => ({ text: format(task), tone: 'dim' as const })),
      ...(tasks.length > OTHER_LIMIT ? [{ text: `외 ${tasks.length - OTHER_LIMIT}개`, tone: 'dim' as const }] : []),
    ])
  const blocks = [
    first === undefined ? [{ text: '이 세션이 맡은 작업이 없습니다.', tone: 'dim' as const }] : task_rows(first),
    rest.length === 0 ? [] : list('맡은 다른 작업', rest, task => `${task.title} (${format_status(task)})`),
    others.length === 0 ? [] : list('다른 열린 작업', others, task => `${task.title} (${task.status}, ${task.owner})`),
    view.leftover.length === 0 ? [] : [{ text: `⚠ 옛 보드에 남은 항목 ${view.leftover.length}개`, tone: 'warn' as const }],
    [
      ...(view.staleTurns > 0 ? [{ text: `⚠ ${view.staleTurns}턴째 미갱신`, tone: 'warn' as const }] : []),
      format_freshness(view, now),
    ],
  ].filter(block => block.length > 0)

  for (const [index, block] of blocks.entries()) {
    rows.push(...(index === 0 ? [] : [{ text: ' ', tone: 'body' as const }]), ...block)
  }

  return rows
}

// The one line shown when the pane is not beside the transcript.
export function format_band(view: View, now: number): string {
  const [task] = my_tasks(view)
  const parts = view.isWiki ? [] : [NO_WIKI]

  if (task === undefined) {
    parts.push('맡은 작업 없음')
  } else {
    const states = step_states(task)
    const doing = task.steps[states.indexOf('doing')]
    const count = (state: StepState) => states.filter(one => one === state).length

    parts.push(`🎯 ${task.title}`)

    if (doing !== undefined) {
      parts.push(`▶ ${doing.text}`)
    }

    parts.push(`⏸ ${task.waitingOn === '' ? count('waiting') : task.waitingOn}`, `☐ ${count('todo')}`, `✓ ${count('done')}`)
  }

  parts.push(view.staleTurns > 0 ? `⚠ ${view.staleTurns}턴째 미갱신` : format_freshness(view, now).text)

  return parts.join(' │ ')
}

export function format_text(view: View, now: number): string {
  return board_rows(view, now)
    .map(row => row.text)
    .filter(text => text.trim() !== '')
    .join('\n')
}

export function stale_reminder(view: View): string | undefined {
  const hasTask = my_tasks(view).some(is_open)

  if (view.root === '' || view.staleTurns < (hasTask ? REMIND_AFTER : REMIND_NO_TASK_AFTER)) {
    return undefined
  }

  const script = `python3 ${view.root}/scripts/work.py`

  return hasTask
    ? `맡은 작업 파일이 ${view.staleTurns}턴째 갱신되지 않았습니다. 단계가 끝났거나 정해진 것, 기다리는 것이 생겼으면 ${script} 의 step, note, wait, done 으로 적으세요. 바뀐 것이 없으면 무시해도 됩니다.`
    : `일을 했는데 이 세션이 맡은 작업이 없습니다. 한두 번 답하고 끝나는 일이 아니면 ${script} list 로 같은 작업이 있는지 보고 take 하거나, new 로 만들고 take 하세요. 짧은 일이면 무시해도 됩니다.`
}

// The state handed back to Claude after a compaction or a resume.
export function reinjection(view: View, now: number): string | undefined {
  const parts: string[] = []

  if (my_tasks(view).length > 0) {
    parts.push(`이 세션이 맡은 작업의 현재 상태입니다(대화가 요약되거나 재개되어 다시 알립니다).\n${format_text(view, now)}`)
  }

  if (view.leftover.length > 0) {
    parts.push(
      `옛 세션 보드에 남은 항목입니다. 아직 남은 일이면 python3 ${view.root}/scripts/work.py 로 작업 파일에 옮기세요.\n${view.leftover.map(text => `- ${text}`).join('\n')}`,
    )
  }

  return parts.length === 0 ? undefined : parts.join('\n\n')
}
