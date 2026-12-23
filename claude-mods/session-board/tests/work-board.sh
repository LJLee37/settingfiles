#!/usr/bin/env bash
# Writes tests/work-board.ts from the real script, run in a throwaway local folder.
# Run it after local-wiki/ changes, then run the mod's tests.
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
WORK=$(mktemp -d "${TMPDIR:-/tmp}/work-board.XXXXXX")
mkdir "$WORK/scripts"
cp "$HERE"/../local-wiki/*.py "$WORK/scripts/"
export CLAUDE_CODE_SESSION_ID=sid-a
run() { /usr/bin/python3 "$WORK/scripts/work.py" "$@" --as claude-code:test:one >/dev/null; }
run new "견본 작업" --goal "형식 확인" --done-when "시험 통과" --step "하나" --step "둘" --step "셋"
run take 견본-작업
run step 견본-작업 1 --evidence "커밋 abc123" --where "저장소@브랜치"
run wait 견본-작업 2 --on 사용자
{
  printf '%s\n' '// Printed by the real `local-wiki/work.py board`, so a change of its format fails' \
    '// a test instead of leaving a board blank. Made again by tests/work-board.sh.'
  printf 'export const WORK_BOARD: unknown = '
  /usr/bin/python3 "$WORK/scripts/work.py" board --session sid-a | /usr/bin/python3 -c 'import json, sys; print(json.dumps(json.load(sys.stdin), ensure_ascii=False, indent=2))'
} >"$HERE/work-board.ts"
