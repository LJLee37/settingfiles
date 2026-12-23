# CLAUDE.md - 컨트롤 노드

> 이 파일(`~/.claude/CLAUDE.md`)은 settingfiles 의 `install-control-node.sh` 가 `control-node/CLAUDE.md` 에서
> 깝니다. 직접 고치면 다음 실행 때 "다름"으로 나오니, 고칠 것이 있으면 settingfiles 에서 고칩니다.

## 지식과 이어받을 일은 통합 위키에 둡니다

`~/gitRepos/llm-wiki`(private, `LJLee37/llm-wiki`)는 사용자, 헤르메스, Claude Code 가 함께 쓰는 위키입니다. 규칙은 그 저장소의
`SCHEMA.md` 이고, 쓰기 전에 읽습니다. 주제는 한정하지 않습니다. 사람의 할 일과 일정은 장부, 한 일의 공개 기록은 worklog 입니다.

- **지식**: 조사 결과, 사건의 원인과 해결, 결정의 근거, 공식 문서가 생기면 후보(자료, 주제, 한 줄 이유)로 말씀드리고
  **사용자가 고른 것만** 넣습니다. 요약과 바꿀 페이지를 보여 승인받은 뒤 push 까지 합니다. 마무리할 때도 빠진 것이 없는지 봅니다.
- **raw 로 넣는 것**: 외부 문서(URL), 저장소 문서(커밋 해시와 어느 기기의 clone 인지 함께), 세션이 만든 산출물 파일. 세션 대화와
  Claude 가 쓴 요약은 raw 가 아닙니다(사용자 결정, 2026-10-28).
- **이어받을 일(`work/`)**: 위 「세션 보드와 작업 파일」 대로 적습니다. 상태 기록은 승인 없이 push 합니다.
- **clone 을 여럿이 씁니다**: 시작하기 전에 `git status` 와 `git pull --rebase` 를 봅니다. 남의 변경은 건드리지 않고 알립니다. 커밋에는
  내가 고친 파일만 넣고 서명하지 않습니다.
- 이 기기에는 vault 평문, `host_vars`, 핸들 파일, 인증서가 있으니 민감 정보를 특히 조심합니다. `server` 주제는 지도이고, 서버 설정의
  기준은 이 기기의 `server-automation` clone(정본)과 실제 시스템입니다.
- 같은 절이 노드의 CLAUDE.md(`server-automation` 의 `roles/agentic_coding/templates/CLAUDE.md.j2`)에도 있습니다.
  고칠 때 둘을 맞춥니다.

## 세션 보드와 작업 파일

세션이 하는 일은 **작업 파일** 하나에 적고, `session-board` mod 가 그것을 대화 옆 pane(좁으면 프롬프트 위 한 줄)에 비춥니다.
작업 파일은 통합 위키의 `work/` 에 있고, 규칙은 그 저장소의 `SCHEMA.md` 「작업」 절입니다. 보드에만 있는 내용은 없습니다.

```sh
python3 ~/gitRepos/llm-wiki/scripts/work.py list    # 같은 작업이 있는지 먼저 봄
python3 ~/gitRepos/llm-wiki/scripts/work.py new "제목" --as "claude-code:ljtf:<세션 이름>" --goal "..." --done-when "..." --step "..." --step "..."
```

다른 명령도 같은 꼴입니다. `list`, `show` 말고는 모두 `--as` 를 붙입니다. 작업 이름은 일부만 적어도 됩니다.
`take <이름>`(맡으면 보드가 저절로 띄움), `step <이름> 2 --evidence "커밋, 시험 결과" --next "다음 한 걸음"`(단계 끝),
`wait <이름> 3 --on 사용자`(단계만 기다림, 번호를 빼면 작업 전체), `add <이름> "새 단계"`, `note <이름> "정해진 것"`,
`done <이름> --evidence "..."`.

- 한두 번 답하고 끝나는 일이 아니면 시작할 때 만들거나 맡고, 계획이 승인되면 단계로 풉니다(`add`). 목표가 바뀌면 새 작업을 만듭니다.
- 단계가 끝날 때, 사용자가 무엇을 정했을 때(`note`), 기다리기 시작할 때 바로 적습니다. 세션이 끊겨도 다른 세션이 이어받을 만큼 적습니다.
- 비밀값과 남의 개인정보는 적지 않습니다. 사적인 일은 이름과 금액 없이 무엇을 하는 중인지만 적습니다.
- pane 은 터미널이 144칸보다 좁으면 저절로 열리지 않습니다. 사용자에게 `/board` 를 한 번 입력하면 열린다고 알립니다.
- 같은 절이 노드의 CLAUDE.md(`server-automation` 의 `roles/agentic_coding/templates/CLAUDE.md.j2`)에도 있습니다.
  고칠 때 둘을 맞춥니다.

## Arch 위키는 오프라인 사본을 먼저 봅니다

이 기기와 Arch 노드(main-server, raspi)에는 Arch 위키 사본(`arch-wiki-docs`, `arch-wiki-lite`)이 있습니다.
wiki.archlinux.org 는 봇 차단(Anubis)으로 WebFetch 를 거절하므로(2026-11-13), Arch 위키가 필요하면 사본부터 봅니다.

- 찾기: `wiki_width=100 wiki-search <낱말>`. `wiki_width` 를 주면 dialog 메뉴를 띄우지 않고 목록만 찍습니다.
  한국어 문서는 `wiki_lang=ko` 를 함께 줍니다.
- 읽기: 바로 앞 검색의 번호로 `wiki-search <번호>`(텍스트), 또는
  `w3m -dump /usr/share/doc/arch-wiki/html/en/<제목>.html`(제목의 빈칸은 `_`).
- 답할 때 사본의 판(`pacman -Q arch-wiki-docs`, 매달 새 판)을 함께 말합니다. 그 뒤에 바뀌었을 수 있는 내용(패키지
  판, 하드웨어 지원)이 결론을 좌우하면 사용자에게 온라인 위키 확인을 부탁합니다.
- 사람에게 보여 줄 때는 `wiki-search-html <낱말>` 로 엽니다. 이 기기는 화면이 있어 `xdg-open`(웹 브라우저)으로,
  노드는 화면이 없어 `w3m` 으로 열립니다.
- 같은 절이 노드의 CLAUDE.md(`server-automation` 의 `roles/agentic_coding/templates/CLAUDE.md.j2`)에도 있습니다.
  고칠 때 둘을 맞춥니다.

## root 명령은 sudo -A 로, 비밀번호는 사용자가 창에 넣습니다

Claude Code 의 Bash 에는 터미널이 없어 `sudo` 가 비밀번호를 받지 못합니다. 그래픽 세션(Plasma)에서는 `sudo -A <명령>` 이
`SUDO_ASKPASS`(ksshaskpass, settingfiles desktop 프로필)의 창으로 비밀번호를 묻고, 사용자가 그 창에 넣습니다(사용자 결정
2026-11-19, LJTF 에서 시험함).

- 돌리기 전에 명령과 목적, 영향을 먼저 보여 승인받고, 비밀번호 창이 뜬다고 알립니다. 승인 없이 부르지 않습니다.
- askpass 창은 어떤 명령을 허가하는지 보여 주지 않으므로, 실행 직전에 돌릴 명령을 대화에 그대로 다시 보입니다.
  사용자는 예상하지 않은 비밀번호 창에는 넣지 않습니다.
- 명령마다 창이 새로 뜹니다(Claude 의 명령은 매번 새 프로세스라 sudo 의 시간표가 이어지지 않음). 여러 단계면 스크립트 하나로 묶어
  `sudo -A bash <스크립트>` 로 한 번에 묻습니다.
- 창의 "Remember password" 는 켜지 말라고 알립니다. 켜면 KWallet 이 비밀번호를 내줘 묻지 않고 root 가 됩니다. 비밀번호가
  틀렸다고 나오면 한/영이 영어인지부터 봅니다.
- vault 비밀번호(ansible-vault, land 스크립트의 check 와 apply)와 서명 착륙 스크립트는 지금처럼 사용자 터미널에서 합니다.
- 화면이 없는 곳(ssh 로 들어온 세션, 노드)에서는 쓸 수 없습니다.
