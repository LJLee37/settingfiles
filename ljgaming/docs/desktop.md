# LJGaming 의 데스크톱: 세션, 화면, 소리

CLAUDE.md 에서 옮긴 자세한 내용입니다(2026-12-23).

## 로그인 세션과 입력기

- **herdr** 에 main-server 가 머신으로 등록돼 켜져 있습니다. 연결이 끊기면 약 30초마다 다시 붙으려 하고, 그때 토큰이
  꽂혀 있으면 PIN 을 묻습니다(연결돼 있는 동안은 묻지 않음). 끄려면 `herdr machine disable <id>` 입니다.
- **linger**(`loginctl enable-linger ljlee`)로 herdr 서버가 로그아웃 뒤에도 남습니다. 그래서 사용자 관리자와 세션 D-Bus
  도 남습니다. `WantedBy=default.target` 서비스는 다음 로그인 때 다시 뜨지 않고, D-Bus 서비스 파일은 ReloadConfig
  전까지 반영되지 않습니다.
  - **세션이 끝났다 다시 시작한 뒤**(로그아웃했다 들어옴, 로그인 화면 바꾸기): Plasma 가 끝나며 사용자 관리자 환경에서
    `XDG_CURRENT_DESKTOP` 을 지우는데, 그 사이에 깨워진 xdg-desktop-portal 은 KDE 포털을 고르지 않고 떠서 다음 로그인에도
    그대로 남습니다. 화면 공유, 스크린샷, 원격 제어가 빠집니다(2026-11-19 Discord 화면 공유). 확인은 `busctl --user
    get-property org.freedesktop.portal.Desktop /org/freedesktop/portal/desktop org.freedesktop.portal.ScreenCast version` 이
    "No such interface" 인지, 해결은 `systemctl --user restart xdg-desktop-portal` 입니다. 막는 설정(drop-in)은 두지 않고
    문서로만 둡니다(사용자 결정 2026-11-20). 같은 때 WayDroid 도 다시 열어야 합니다(`ljgaming/docs/waydroid.md`).
  - 로그인 화면은 세션 안에서 멈추지 말고 disable, enable 뒤 재부팅으로 바꿉니다. 데스크탑(GNOME 등)을 지운 뒤에도 그
    사용자 서비스가 지워진 실행 파일로 남아 돌므로 재부팅합니다.
- **한글 입력**: `~/.config/environment.d/60-ibus-xim.conf` 의 `XMODIFIERS=@im=ibus`(plasma 프로필의 `plasma.sh` 가
  만듦)와, Steam 에만 둔 `GTK_IM_MODULE=ibus`(데스크톱 파일 사본, 이것도 `plasma.sh` 가 만듦)입니다. Plasma Wayland 에서 XWayland 앱(Steam)의
  한글 입력 때문입니다. 사용자가 화상 키보드를 켜 둔 동안에는 KWin 입력기가 Plasma Keyboard 라 실제 키보드로 한글이 안 되고
  `--check plasma` 가 InputMethod 를 "필요"로 냅니다(`ljgaming/docs/osk.md`, `osk-toggle off` 로 돌아감).
- **Discord** 는 기본값(네이티브 Wayland)으로 씁니다. 한글 조합 중 Shift+Enter 가 줄바꿈이 아니라 전송이 되는 문제는
  감수합니다(사용자 결정 2026-11-18). XWayland 로 고정하는 우회(`--ozone-platform=x11` 과 `GTK_IM_MODULE=ibus`)는
  시험해 보고 되돌렸고, 그 파일은 `~/install-logs/discord-x11-20261118/` 에 있습니다.

## Plasma 화면 (2026-11-18)

테마, 패널, Dolphin 미리보기, 전원과 화면 잠금, 자연 스크롤, 한/영 키, Steam 한글 입력 사본은 plasma 프로필의
`plasma.sh` 가 맞춥니다(`./install-profile.sh --check plasma` 로 확인). 프로필에 넣지 않은 것은 배경 이미지와 모니터별
설정(HDR, 밝기, 주사율. `~/.config/kwinoutputconfig.json` 과 `kwinrc` 의 `[Windows_HDR]`)입니다.

- **테마**: Breeze 어두운 테마 위에 색 구성표 "하늘보라 다크"(저장소 `profiles/plasma/SkyVioletDark.colors`, Breeze Dark
  바탕에 선택, 포커스, 링크는 하늘색, 마우스 올림과 방문 링크는 보라색), 아이콘은 Tela-circle-purple-dark
  (`tela-circle-icon-theme-purple`)입니다. 바꾸기 전 설정은 `~/install-logs/theme-backup-20261118/` 에 있습니다.
- **터미널 앱**: Konsole 이 없으므로 `kdeglobals` 의 `[General] TerminalApplication=ghostty` 입니다(desktop 프로필의
  `desktop.sh` 가 정함). Terminal=true 앱
  (메뉴의 htop)과 Dolphin 의 "터미널 열기"가 이 값을 쓰고, 없으면 konsole 을 찾다가 실패합니다. `TerminalService` 는
  비워 둡니다. Ghostty 데스크톱 파일이 `--gtk-single-instance=true` 로 열어 작업 폴더가 넘어가지 않을 수 있습니다.
- **패널**: 두 화면(LG 2560x1080, Samsung 1920x1080) 모두 하단 패널이고 위젯 구성과 순서가 같습니다(`profiles/plasma/panels.js`).
  작업 표시줄은 모든 화면의 창을 보여 줍니다. 트레이 설정은 패널마다 따로 저장되며 서로 맞추지 않습니다(사용자 결정).
  작업 표시줄은 아이콘과 창 제목을 보이는 작업 관리자(`org.kde.plasma.taskmanager`)이고, 켠 앱은 고정 아이콘 자리에 들어가
  끌어 옮긴 순서가 고정 앱 목록에 남습니다(`separateLaunchers=false`, 수동 정렬. 사용자 2026-11-20). 아이콘 전용은 위젯 이름으로
  정해져(icontasks) 설정으로 못 바꾸므로, 옛 기기는 `plasma.sh` 가 plasmashell 을 잠깐 멈추고 plugin 키만 바꿉니다. 고정 앱
  목록(launchers)은 기기마다 다르고 프로필이 건드리지 않습니다.
- **전원과 잠금**: 전원 연결 때 15분 뒤 화면 어둡게, 30분 뒤 끄기, 자동 절전 안 함. 30분 뒤 화면 잠금(잠그면 바로 비밀번호).
- **마우스**: 모든 마우스가 자연 스크롤입니다(사용자 2026-11-18, `kcminputrc` 의 `[Libinput][Defaults][Pointer]`). 장치별
  그룹에 값이 있으면 그것이 우선합니다.
- **모니터**(프로필에 없음, 다시 깔면 손으로. 2026-11-19 `kscreen-doctor -o` 기준): 화면 0 은 LG(DP-3, 주 모니터, 오른쪽
  1920,0) 2560x1080 74.99 Hz 에 HDR 과 넓은 색 영역을 켜고 SDR 밝기 250 nits, 최대 밝기를 250 nits 로 덮어씀(EDID 248),
  DDC 밝기 90% 입니다. 화면 1 은 Samsung(HDMI-A-1, 왼쪽 0,241) 1920x1080 60 Hz, HDR 없음, 밝기 100% 입니다. 둘 다 배율 1,
  sRGB. HDR 값은 사용자가 직접 맞춘 것이고 `kwinrc` 의 `[Windows_HDR] MaxLuminance=250`, `Reference=250` 과 함께 갑니다.
- **배경**: 바탕화면과 잠금 화면은 `~/Pictures` 아래 배경 모음 폴더의 파일입니다. 폴더를 옮기거나 이름을 바꾸면 배경이
  풀립니다. 같은 모음이 NAS 의 `ljlee/10-Media/Photos` 아래에도 있습니다.
- **Dolphin**: `kdeglobals` 의 `[PreviewSettings] MaximumRemoteSize=52428800` 으로 원격 파일도 50 MiB 까지 미리보기를
  만듭니다.
- **키보드**: 오른쪽 Alt 를 한/영 키로 씁니다(`kxkbrc` 의 `[Layout] Options=korean:ralt_hangul`, `ResetOldOptions=true`,
  `Use=true`, `plasma.sh` 가 정함). 그 전에는 한/영 전환이 KRunner 를 열었습니다. KWin 은 `kwriteconfig6 --notify` 로 값이
  실제로 바뀔 때만 다시 읽습니다. 값이 같으면 빈 값으로 바꿨다가 되돌립니다.

## 소리와 GPU

- **소리**: FX-AUDIO-D802C(USB DAC)는 24bit/96kHz 로 고정입니다. 다른 장치는 각자 최대 레이트를 씁니다. 바꿀 때는
  `audio-rate`(앱 "오디오 샘플레이트")를 씁니다. 규칙은 `~/.config/wireplumber/wireplumber.conf.d/60-audio-rate.conf`
  에 있습니다.
  절전 복귀 뒤 D802C 가 백색소음을 내서, `/etc/systemd/system/ljlee-pipewire-resume.service` 가 복귀 2초 뒤 사용자
  PipeWire 를 다시 시작합니다.
- **GPU 사용량**은 nvtop(settingfiles 의 gpu-nvidia 프로필)이나 nvidia-smi 로 봅니다. htop 의 GPU 미터는 `/proc/*/fdinfo` 의 `drm-engine-*` 를 더하는데
  NVIDIA 드라이버는 그 키를 내지 않아 늘 0 입니다.
