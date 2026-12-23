// The board shows task files of the shared wiki (work/*.md) and keeps nothing of
// its own. These are the parts of a task file as `scripts/work.py board` prints
// them; a machine without the wiki has the same files in a local folder.

// who and on are '' when nobody holds the step or it waits on nothing.
export type Step = { done: boolean; text: string; who: string; on: string }

export type Task = {
  name: string
  title: string
  status: string
  owner: string
  waitingOn: string
  updated: string
  // Ids of the sessions that hold the task or one of its steps.
  sessions: string[]
  // The name this session goes by in the task; '' in a task of others.
  actor: string
  goal: string
  doneWhen: string
  steps: Step[]
  handover: { label: string; text: string }[]
  evidence: string[]
}

export type Reading = { version: 1; isLocal: boolean; isFetched: boolean; tasks: Task[] }

export type View = {
  sessionId: string
  // The folder that holds scripts/work.py; '' where there is neither wiki nor local folder.
  root: string
  isWiki: boolean
  tasks: Task[]
  // When the tasks were last known to match the remote (or the local files); 0 before that.
  readAt: number
  isFetched: boolean
  // Turns that did work without writing a task, since the last write.
  staleTurns: number
  // Open items on this session's board from before 0.3.0, for as long as it has no task.
  leftover: string[]
}

// auto: open beside the transcript, never above the prompt.
// asked: the person ran /board, so it stays wherever the surface seats it.
// closed: the person closed it by hand, so it stays closed this session.
export type PaneMode = 'auto' | 'asked' | 'closed'

declare module 'claude-code' {
  interface PluginState {
    'session-board': {
      view: Shaped<View>
      tickedAt: number
      paneMode: PaneMode
    }
  }
}
