// Printed by the real `local-wiki/work.py board`, so a change of its format fails
// a test instead of leaving a board blank. Made again by tests/work-board.sh.
export const WORK_BOARD: unknown = {
  "version": 1,
  "isLocal": true,
  "isFetched": true,
  "tasks": [
    {
      "name": "2026-12-24-견본-작업",
      "title": "견본 작업",
      "status": "진행중",
      "owner": "claude-code:test:one",
      "waitingOn": "",
      "updated": "2026-12-24 12:26",
      "sessions": [
        "sid-a"
      ],
      "actor": "claude-code:test:one",
      "goal": "형식 확인",
      "doneWhen": "시험 통과",
      "steps": [
        {
          "done": true,
          "text": "하나",
          "who": "",
          "on": ""
        },
        {
          "done": false,
          "text": "둘",
          "who": "",
          "on": "사용자"
        },
        {
          "done": false,
          "text": "셋",
          "who": "",
          "on": ""
        }
      ],
      "handover": [
        {
          "label": "지금 상태",
          "text": "단계 1/3 끝, 마지막: 하나"
        },
        {
          "label": "다음 한 걸음",
          "text": "둘"
        },
        {
          "label": "작업 위치",
          "text": "저장소@브랜치"
        },
        {
          "label": "조심할 것",
          "text": "없음"
        }
      ],
      "evidence": [
        "커밋 abc123"
      ]
    }
  ]
}
