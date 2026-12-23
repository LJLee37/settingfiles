# CLAUDE.md - LJGaming (게이밍 데스크탑)

> 이 파일(`~/.claude/CLAUDE.md`)은 settingfiles 의 `ljgaming/install.sh` 가 `ljgaming/CLAUDE.md` 에서 깝니다(2026-11-17).
> 직접 고치면 다음 실행 때 "다름"으로 나오니, 고칠 것이 있으면 사용자에게 말씀드리고 저장소의 `ljgaming/CLAUDE.md` 를
> 고칩니다(이 기기에서 해도 됩니다. 아래 "settingfiles" 절).

## 이 기기

- **LJGaming**: i5-14400F(내장 그래픽 없음), RTX 2080. Windows 와 듀얼 부팅하는 Arch 입니다.
  - Samsung NVMe 의 p1~p4 는 Windows 입니다(ESP, MSR, C:, 복구).
  - p5 는 Arch 로, btrfs `ljgaming-root` 에 서브볼륨 `@ @home @snapshots @var_log @pkg` 가 있습니다.
- **부팅**: GRUB(`EFI/Arch`)과 os-prober 를 씁니다. Windows ESP 를 `/efi` 에 같이 마운트하고, `/boot` 는 btrfs 루트 안에
  있습니다. Secure Boot 는 꺼져 있습니다.
- **그래픽과 데스크톱**: nvidia-open(systemd 기반 initramfs, HOOKS 에 `kms` 없음). Plasma 6(Wayland)만
  씁니다. GNOME 은 2026-11-19 에 지웠고(사용자 승인), 로그인 화면은 plasma-login-manager 입니다.
- **프로필**: settingfiles 의 `base snapshots cpu-intel gpu-nvidia desktop plasma gaming apps office` 입니다(2026-11-19). 이 기기는
  `hosts/*.env` 가 없으니 `./install-profile.sh --check <위 목록>` 으로 빠진 것을 봅니다. 프로필에 없이 손으로 깐 것(os-prober,
  pam-u2f, shairport-sync 와 nqptp, waydroid-nvidia-bin 과 waydroid-script-git)은 아래 문서에 있습니다.
- **설치 방법**: LJINST 임시 USB 에서 `~/docs` 의 문서대로 깔았습니다(2026-11-17). settingfiles 의 설치 스크립트
  (install0~2)는 쓰지 않았고 `set.sh` 만 돌렸습니다. 기록은 `~/waydroid-setup-log.md` 와 `~/install-logs/` 에 있습니다.
- **server-automation 이 관리하지 않습니다**(사용자 결정 2026-11-17).
  - nftables 가 들어오는 연결을 막고, sshd 는 토큰 키와 그 키가 서명한 인증서만 받습니다. 비밀번호와 root 는 막습니다.
  - **포트를 열거나 sshd 설정을 바꾸는 것은 사용자 승인을 받은 뒤에만 합니다.** 여는 것은 모두 LAN 출발지에만 엽니다. openssh 를
    올리거나 설정을 바꾸기 전에 `ljgaming/docs/network.md` 를 읽고, 바꾼 뒤 거기 적힌 확인을 합니다.

## 할 일과 문서

사용자에게는 한국어 존댓말로 답합니다. 문서와 실제가 다르면 추측하지 말고 묻습니다.

다시 깔 때의 절차는 settingfiles 의 문서 셋에 있습니다(2026-11-18). 이 기기의 `~/docs/ljgaming-waydroid.md`,
`~/docs/ljgaming-airplay.md`, `~/docs/pam-u2f-setup.md` 와 같은 내용이고, 바꿀 것은 저장소 쪽을 고칩니다(아래 "settingfiles" 절).

- `ljgaming/docs/waydroid.md`: WayDroid(원스토어용). Plasma 에서만 되고, 소리는 안드로이드 음량을 끝까지 올려 둡니다.
- `ljgaming/docs/airplay.md`: AirPlay 2 수신기(직접 빌드한 shairport-sync 와 nqptp, 보안 갱신은 직접 챙김).
- `ljgaming/docs/osk.md`: 화상 키보드(plasma-keyboard, 2026-11-22). KWin 입력기 자리가 하나라 IBus 와 번갈아 쓰고, 작업
  표시줄의 "화상 키보드 켜기/끄기"(`ljgaming/osk/osk-toggle` 링크)로 바꿉니다. Ghostty(GTK 의 ibus 입력 모듈), 터미널의
  한글 조합, XWayland 앱(Steam, X11 로 뜨는 게임)에서는 안 됩니다.
- `ljgaming/docs/ljtf-vm.md`: LJTF 카드를 재부팅 없이 QEMU/KVM 가상 머신으로 켜서 컨트롤 노드로 씁니다(`ljtf-vm`, 2026-12-14).
  토큰 하나를 `ljtf-vm token in|out` 으로 옮겨 쓰고, 가상 머신에 넘긴 동안은 이 기기의 sudo 와 서명이 그 토큰으로 안 됩니다.
  가상 머신이 도는 동안 카드를 이 기기에서 마운트하거나 잠금 해제하지 않고, 완전히 꺼진 뒤 뺍니다.
- `ljgaming/docs/network.md`: 방화벽이 여는 포트와 sshd 가 받는 것, 바꾼 뒤 확인하는 법.
- `ljgaming/docs/desktop.md`: 로그인 세션(linger, 포털), 한글 입력, Discord, Plasma 테마와 패널, 모니터 값, 소리.
- `docs/pam-u2f.md`: sudo 와 polkit 의 토큰 터치(아래 "root 권한"). 토큰을 바꾸거나 되돌리는 법도 있습니다.

이 기기의 `~/docs` 에 있는 것:

- `~/docs/handoff-ljinst-to-desktop.md`: USB 에서 넘어올 때의 상태와 다음 할 일입니다.
- `~/docs/dualboot-waydroid-plan.md`: 이중 부팅과 WayDroid 계획, 단계별 경과입니다.
- `~/docs/gaming-daily-setup.md`: Steam, 일상 패키지.
- `~/docs/airplay-receiver-setup.md`: AirPlay 수신기 조사와 계획. 목표는 사용자가 "24bit/48kHz 또는 96kHz 비트퍼펙트"로
  바꿨습니다.
- `~/docs/ljgaming-trial-and-error.md`: 이 기기에서 겪은 시행착오(증상, 원인, 해결).
- 한 일은 `~/waydroid-setup-log.md` 에 이어 적습니다(실행한 명령, 판, 결과, 실패와 조치).

## root 권한

- 이 Claude Code 에서는 `! sudo` 로 비밀번호를 넣을 수 없습니다(터미널이 없음).
- root 가 필요한 일은 명령과 목적, 영향을 먼저 보여 승인받습니다. 승인받으면 둘 중 하나로 돌립니다(2026-11-19 사용자 결정,
  이 기기에서 시험함).
  - **한 줄짜리**: `sudo -A <명령>`. 비밀번호는 ksshaskpass 창이 묻습니다(`SUDO_ASKPASS`, desktop 프로필). 명령마다 다시
    묻습니다(터미널이 없어 sudo 시간표가 이어지지 않음).
  - **여러 단계**: 스크립트 파일로 묶어 `pkexec /usr/bin/bash <스크립트>`. 비밀번호와 터치가 한 번이고 스크립트와 출력이
    `~/install-logs` 에 남습니다.
  - 어느 쪽이든 사용자가 로그인 비밀번호를 넣고 이어서 FIDO2 토큰(A 나 B)을 터치합니다(2026-11-17, 토큰은 2026-11-18 부터).
- **돌리기 전에 사용자에게 토큰을 꽂아 달라고 말하고, "비밀번호 다음에 토큰 터치"라고 미리 알립니다.** sudo -A 의 터치
  안내("Please touch the FIDO authenticator.")는 창으로 오지 않고 Claude 의 명령 출력에만 나옵니다. 토큰이 없으면
  비밀번호가 맞아도 실패하고, 화면에는 비밀번호가 틀린 것처럼 보입니다.
- askpass 창은 어떤 명령을 허가하는지 보여 주지 않으므로, 실행 직전에 돌릴 명령을 대화에 그대로 다시 보입니다. 창의
  "Remember password" 는 sudo 비밀번호에 켜지 말라고 알립니다(켜면 로그인 비밀번호가 KWallet 에 들어감).
- sudo 와 polkit 은 `/etc/pam.d/sudo` 와 `/etc/pam.d/polkit-1` 에서 비밀번호(system-auth) 다음에 pam_u2f 를
  요구합니다(`/etc/u2f_mappings`, root 소유, origin 과 appid `pam://LJGaming`). 등록 정보를 사용자 홈
  (`~/.config/Yubico`)에 두지 않는 것은 약한 로그인 비밀번호만으로 바꿔칠 수 있기 때문입니다. 로그인 화면(plasma-login-manager), su,
  콘솔 로그인은 그대로이고, root 비밀번호가 비상구입니다. 절차와 토큰 교체, 되돌리기는 settingfiles 의 `docs/pam-u2f.md`
  입니다.
- 파티션, 포맷, 부트로더, 펌웨어 부트 항목은 명령 하나씩 승인받습니다. Windows 파티션과 ESP 의 `EFI/Microsoft` 는
  건드리지 않습니다.
- `grub-mkconfig` 는 `LC_ALL=C` 로 돌립니다. 한국어 로케일에서는 번역문의 서식(`%1$s`) 때문에 실패하고, grub.cfg 는
  그대로 남습니다.

## 패키지

- 그룹째 깔지 않고 쓰는 것만 이름으로 깝니다. 기준은 settingfiles 의 `profiles/*.txt` 입니다. 설치 때 `gnome` 그룹을
  통째로 깔았다가 원치 않는 앱이 들어와 정리한 적이 있습니다.
- 이 기기는 settingfiles 스크립트 없이 깔아서 base 의 패키지도 다른 것의 의존성으로만 들어와 있을 수 있습니다. 프로필을
  통째로 지울 때는 지울 목록을 남는 프로필 목록과 맞춰 보고, 남길 것은 먼저 `pacman -D --asexplicit` 로 표시합니다
  (2026-11-19 GNOME 을 지울 때 openssh 가 같이 빠져 다시 깔았음).
- 터미널은 Ghostty 하나만 씁니다. 편집기는 nvim 이고, `vim` 은 nvim 을 가리키는 링크입니다. gnome-text-editor 는
  지웠습니다(nvim 으로 충분, 사용자 2026-11-17).
- AUR 헬퍼(yay, paru)는 쓰지 않습니다. `git clone https://aur.archlinux.org/<이름>.git ~/aur/<이름>` 를 한 뒤 PKGBUILD 를
  보여 드리고, 승인을 받으면 `makepkg -si` 를 돌립니다.
- snapper 와 snap-pac 이 pacman 전후에 스냅샷을 남깁니다. 되돌릴 때는 `snapper list` 를 봅니다. 루트를 되돌리는 것은
  LJINST USB 로 부팅해 ArchWiki 「Snapper」 의 서브볼륨 교체 절차로 합니다.

## 로그인, 비밀 저장소, SSH (2026-11-18)

- **비밀 저장소는 KWallet** 입니다. `/etc/pam.d/plasmalogin` 의 pam_kwallet5 로 로그인 비밀번호와 함께 저절로 열립니다.
  gnome-keyring 과 옛 키링 파일(`~/.local/share/keyrings`)은 2026-11-19 GNOME 과 함께 지웠습니다.
- **SSH 에이전트**는 OpenSSH 의 `ssh-agent.socket` 과 ksshaskpass 입니다(`~/.config/environment.d/61-ssh-agent.conf`).
  gcr-ssh-agent 는 FIDO2(sk) 키로 서명하지 못합니다. `~/.ssh/config` 의 main-server 블록이 이 에이전트와 토큰 A, B 의
  sk 키를 씁니다. 같은 파일의 `SSH_ASKPASS_REQUIRE=prefer` 로 터미널에서 돌려도 토큰 PIN 을 ksshaskpass 창으로 묻습니다
  (2026-11-19, desktop 프로필. pull 뒤 `./install-profile.sh desktop` 과 다시 로그인부터). 토큰 PIN 은 창의 Remember
  password 를 켜지 않습니다. 에이전트에 올린 토큰 키도 쓸 때마다 PIN 과 터치를 묻습니다.
- **로그아웃했다 들어온 뒤** 화면 공유나 스크린샷이 안 되면 `systemctl --user restart xdg-desktop-portal` 입니다. linger 때문에
  사용자 서비스가 다시 뜨지 않는 일도 있습니다. 까닭과 확인법은 `ljgaming/docs/desktop.md` 에 있습니다.
- 로그인 화면은 세션 안에서 멈추지 말고 disable, enable 뒤 재부팅으로 바꿉니다.

## Plasma 화면

테마, 패널, 전원, 자연 스크롤, 한/영 키는 plasma 프로필의 `plasma.sh` 가 맞춥니다(`./install-profile.sh --check plasma`). 설정을
손으로 고치지 말고 프로필을 고칩니다. 모니터별 값, 배경, 테마의 자세한 것은 `ljgaming/docs/desktop.md` 에 있습니다.

## settingfiles(닷파일)

- `~/gitRepos/settingfiles` 는 공개 저장소의 `arch` 브랜치 사본입니다. 공개 저장소라 비밀값이 없으므로 이 기기에서도
  고치고 커밋, push 합니다(사용자 결정 2026-11-20). 비밀값이 있는 server-automation 은 이 기기에서 다루지 않습니다.
- **고치기 전에 먼저 `git pull` 합니다.** 어느 노드(이 기기, 컨트롤 노드)에서 작업할지 정해져 있지 않기 때문입니다. 노드
  사이의 작업 분담은 지금은 사용자가 정합니다(나중에는 설계 중인 저장소에서 나눌 예정).
- 공개 저장소이므로 커밋 전에 바뀐 내용(diff)을 사용자에게 보여 드리고 확인받습니다. 개인 정보(NAS 주소, 도메인, 기기 ID,
  이메일)는 넣지 않습니다.
- 커밋 메시지와 파일에 넣지 않는 것(사용자 규칙, 2026-11-23 컨트롤 노드가 988c55f 를 3ce3e4a 로 고쳐 force-push):
  - 게임 이름. 고전 게임은 괜찮습니다(사용자 2026-11-18). 필요하면 "X11 로 뜨는 게임"처럼 씁니다.
  - 개인 사정. "마우스만으로도 쓰려고"처럼 쓰임새만 적습니다.
  - 키보드에 없는 문자 다섯: 가운뎃점(U+00B7), 줄표(U+2014), 말줄임표(U+2026), 오른쪽 화살표(U+2192), 절 기호(U+00A7).
    "로", "에서", 쉼표처럼 말로 풉니다. 오른쪽 화살표는 `->` 로 써도 됩니다(사용자 2026-11-23).
  - 커밋 전에 `git diff --cached` 와 커밋 메시지를 `grep -nP '[\x{00B7}\x{2014}\x{2026}\x{2192}\x{00A7}]'` 와 게임 이름으로
    훑습니다.
- 커밋은 토큰으로 서명하고 push 는 SSH 로 합니다. 이 사본의 `.git/config` 에 `gpg.format=ssh`,
  `user.signingKey=~/.ssh/ljlee_sk_a`, `commit.gpgSign=true`, push 주소 `git@github.com:LJLee37/settingfiles.git`,
  `core.sshCommand`(토큰 A, B 키만 씀)가 있습니다. 서명과 push 모두 토큰 PIN(ksshaskpass 창)과 터치를 묻고, 받기(fetch)는
  https 라 토큰이 필요 없습니다. 토큰 B 만 꽂혀 있으면 `git -c user.signingKey=~/.ssh/ljlee_sk_b commit` 으로 서명합니다.
  이 설정은 저장소 파일이 아니라 다시 클론하면 다시 둡니다. github.com 호스트 키는 `https://api.github.com/meta` 의 값을
  `~/.ssh/known_hosts` 에 넣었습니다(2026-11-20).
- 닷파일(`.zshrc`, `init.vim`, Ghostty, herdr, tmux)은 이 저장소를 가리키는 링크입니다. 링크된 파일을 고치는 것은 저장소를
  고치는 것이므로 위 절차(pull, diff 확인, 서명 커밋, push)로 합니다. 다른 노드는 pull 하고 필요하면 `zsh set.sh` 를 다시
  돌립니다.
- `set.sh` 는 패키지를 깔지 않습니다. 필요한 명령(git, curl, nvim, tmux, pnpm, fastfetch)이 base 프로필에 있습니다.
- 이 파일과 Claude Code mod 는 `ljgaming/install.sh` 가 깝니다. `git pull` 뒤에 다시 돌리면 이 파일이 새 판이 됩니다.
  mod 는 저장소의 `claude-mods/` 폴더에서 바로 읽으므로 pull 만으로 새 세션부터 새 판입니다.
- `git pull` 은 커밋 서명을 확인합니다(2026-11-19, `ljgaming/install.sh` 가 `~/.config/git/allowed_signers` 와
  `merge.verifySignatures` 를 둠, 토큰 A, B 의 공개 키는 저장소의 `git-allowed-signers`). 서명이 없거나 모르는 키라서 pull 이
  멈추면 우회하지 말고 사용자에게 알립니다. `allowed_signers` 는 저장소 파일이 바뀌어도 저절로 바꾸지 않습니다.
- GitHub 는 로그인 없이 받을 수 있는 공개 저장소만 클론합니다. 비공개 저장소의 내용이 필요해 보이면 멈추고 사용자에게
  말씀드립니다.

## 세션 보드와 작업 파일

세션이 하는 일은 **작업 파일** 하나에 적고, `session-board` mod 가 그것을 대화 옆 pane(좁으면 프롬프트 위 한 줄)에 비춥니다.
이 기기에는 통합 위키를 두지 않으므로 `~/.claude/local-wiki/` 에 위키와 같은 스크립트와 형식의 작업 파일을 둡니다(GitHub 에 올리지
않음). 그래서 보드에 "위키 연결 안 됨" 이 뜨는 것이 정상입니다.

```sh
python3 ~/.claude/local-wiki/scripts/work.py list    # 같은 작업이 있는지 먼저 봄
python3 ~/.claude/local-wiki/scripts/work.py new "제목" --as "claude-code:ljgaming:<세션 이름>" --goal "..." --done-when "..." --step "..." --step "..."
```

다른 명령도 같은 꼴입니다. `list`, `show` 말고는 모두 `--as` 를 붙입니다. 작업 이름은 일부만 적어도 됩니다.
`take <이름>`(맡으면 보드가 저절로 띄움), `step <이름> 2 --evidence "커밋, 시험 결과" --next "다음 한 걸음"`(단계 끝),
`wait <이름> 3 --on 사용자`(단계만 기다림, 번호를 빼면 작업 전체), `add <이름> "새 단계"`, `note <이름> "정해진 것"`,
`done <이름> --evidence "..."`.

- 한두 번 답하고 끝나는 일이 아니면 시작할 때 만들거나 맡고, 계획이 승인되면 단계로 풉니다(`add`). 목표가 바뀌면 새 작업을 만듭니다.
- 단계가 끝날 때, 사용자가 무엇을 정했을 때(`note`), 기다리기 시작할 때 바로 적습니다. 세션이 끊겨도 다른 세션이 이어받을 만큼 적습니다.
- 비밀값과 남의 개인정보는 적지 않습니다. 사적인 일은 이름과 금액 없이 무엇을 하는 중인지만 적습니다.
- pane 은 터미널이 144칸보다 좁으면 저절로 열리지 않습니다. 사용자에게 `/board` 를 한 번 입력하면 열린다고 알립니다.
- `usage-meter` mod 는 프롬프트 아래 상태줄에 사용량을 띄웁니다. 두 mod 는 컨트롤 노드와 같은 것입니다.
- 다른 기기가 이어받을 일은 컨트롤 노드의 세션에 알려 통합 위키에 올리게 합니다.

## 알게 된 것은 컨트롤 노드의 통합 위키로 보냅니다

사용자의 통합 위키(llm-wiki, 비공개. 지식과 이어받을 일)는 이 기기에 없습니다. 조사 결과, 사건의 원인과 해결, 결정의 근거처럼 남길 만한
것이 생기면 후보(자료, 한 줄 이유)로 사용자에게 말씀드립니다. 넣는 일은 컨트롤 노드에서 합니다.

## Arch 위키는 오프라인 사본을 먼저 봅니다

온라인은 WebFetch 를 거절하곤 합니다. `wiki_width=100 wiki-search <낱말>` 로 찾고(한국어는 `wiki_lang=ko`), 나온 번호로
`wiki-search <번호>` 를 불러 읽습니다. 답할 때 사본의 판(`pacman -Q arch-wiki-docs`)을 함께 말하고, 그 뒤에 바뀌었을 내용이
결론을 좌우하면 사용자에게 온라인 확인을 부탁합니다.

## 그 밖에

- **herdr**: `~/.local/bin/herdr` 에 있고 Claude 통합이 깔려 있습니다. 설정은 settingfiles 의 `herdr-config` 링크입니다.
- **네트워크**: iPhone, iPad, 컨트롤 노드가 이 기기와 같은 서브넷에 있습니다(사용자 2026-11-17).
- **NAS**: main-server 의 NAS 는 IKEv2 VPN 연결 "main-server VPN"(networkmanager-strongswan, EAP 사용자 ljlee,
  비밀번호는 저장하지 않음)을 켠 뒤 SMB 로 봅니다. 공유는 public, ljlee, timemachine-ljlee 입니다. 주소는
  NetworkManager 연결 정보에 있습니다(공개 저장소라 여기 적지 않음).
- **비밀값**: Wi-Fi 비밀번호와 로그인 정보는 출력하거나 문서에 적지 않습니다.
