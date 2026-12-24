# desktop 프로필 설정: 블루투스 서비스, 기본 편집기 nvim, 터미널 앱 Ghostty, SSH 에이전트(FIDO2), DNS 고정.
#
# 기본 텍스트 편집기는 nvim 입니다(2026-11-13 사용자 결정). nvim 의 데스크톱 파일이 받는 MIME 형식마다 이 사용자의
# ~/.config/mimeapps.list 에 기본으로 적습니다(GNOME, Plasma 둘 다 이 파일을 봄). 셸의 $EDITOR 는 .zshrc 가 이미 nvim 입니다.
# 파일 이름은 neovim 0.13.0 에서 nvim.desktop 이 org.neovim.nvim.desktop 으로 바뀌었습니다(2026-12-24 확인). 그 전 판을 쓰는
# 기기도 있을 수 있어 둘 가운데 있는 것을 씁니다.
# nvim, htop 처럼 터미널에서 도는 앱(Terminal=true)을 띄우는 터미널은 데스크톱마다 따로 정합니다.
#  - GTK(GLib): xdg-terminal-exec 가 ~/.config/xdg-terminals.list 의 앱을 고름
#  - KDE(KIO 6.32): kdeglobals [General] TerminalApplication, 없으면 konsole 이라 Konsole 이 없는 기기에서는
#    "터미널 konsole 을 찾을 수 없음"으로 실패함(2026-11-18 LJGaming). Dolphin 의 "터미널 열기"도 이 값을 봄.
#    TerminalService 는 비워 둡니다. Ghostty 데스크톱 파일의 Exec 에 --gtk-single-instance=true 가 있어 작업 폴더가 안 넘어갈 수 있음.
# GNOME Terminal 과 Konsole 은 OSC 52 를 받지 않아 Ghostty 로 둡니다(ghostty-config). 모두 사용자 설정이라 설치 중
# chroot(root)에서는 건너뛰고, 첫 부팅 뒤 사용자로 다시 돌리면 채웁니다.
#
# SSH 에이전트: GNOME 의 gcr-ssh-agent 는 FIDO2(sk-*) 키 서명을 구현하지 않아 "agent refused operation" 으로 실패합니다.
# 그래서 OpenSSH 자체 에이전트(사용자 유닛 ssh-agent.socket)를 켜고 gcr-ssh-agent 는 mask 합니다. 이 유닛은 켜질 때
# SSH_AUTH_SOCK 을 자기 소켓으로 덮어쓰고, GNOME 세션(gnome-session 51 의 gnome-session-services.target)이 Wants= 로
# 끌어오므로 disable 만으로는 다음 GNOME 로그인에 다시 켜집니다(2026-11-18 LJTF 에서 disabled 인데 active 로 확인).
# environment.d 로 GNOME, Plasma 세션 모두 같은 에이전트와
# ksshaskpass 를 씁니다. SSH_ASKPASS_REQUIRE=prefer 로 터미널에서 돌려도 토큰 PIN 과 키 암호를 ksshaskpass 창으로 묻습니다
# (2026-11-19 사용자 결정, ArchWiki 「KDE Wallet」). 토큰 PIN 은 창의 Remember password 를 켜지 않습니다(지갑이 열린 동안 터치만으로
# 쓰이게 됨). 키 파일 암호(인증서 키 id_ed25519)는 기억시켜도 됩니다.
# SUDO_ASKPASS 도 같은 창으로 둡니다. 터미널이 없는 곳(Claude Code 의 Bash)에서 sudo -A <명령> 을 부르면 비밀번호를 창으로
# 묻습니다(2026-11-19 사용자 결정, LJTF 에서 시험). sudo 비밀번호는 Remember password 를 켜지 않습니다(켜면 묻지 않고 root 가 됨).
# 에이전트는 Plasma 보다 먼저 뜰 수 있습니다(ssh 로 먼저 들어오면 그때 켜짐). 그러면 화면 정보(DISPLAY) 없이 떠서 PIN 창을 띄우지 못하고
# 토큰 서명이 "incorrect passphrase supplied" 로 실패합니다(2026-12-24 LJTF: 에이전트 11:04:05, Plasma 11:05:22). 그래서
# 에이전트에는 창을 부르는 때의 화면 정보를 사용자 관리자에게서 읽는 래퍼(ASKPASS_BIN)를 주고, force 로 늘 부르게 합니다.
# DISPLAY 의 값은 에이전트가 터치 안내 창을 건너뛰지 않게 할 뿐이고, 래퍼가 지금 값으로 바꿉니다.
# environment.d 는 사용자 관리자가 다시 뜰 때 읽으므로(linger 면 재부팅) 지금 관리자에는 set-environment 로도 넣습니다.
#
# DNS 고정: NetworkManager 전역 DNS 로 모든 연결(VPN 포함)의 DNS 를 1.1.1.1, 1.0.0.1, 8.8.8.8 로 덮습니다(2026-11-24 사용자
# 결정). 집 통신사의 기본 DNS 가 "local" 의 SOA 질의에 답을 주어(NXDOMAIN 이 아님) nss-mdns 가 스스로 물러났고, 그래서
# LJTF.local, LJGaming.local 이 엉뚱한 공인 주소로 풀렸습니다(2026-11-23, ArchWiki 「Avahi」 의 nss-mdns 절). 세 DNS 는 NXDOMAIN 을
# 줍니다. 서버들의 VPN 이 주는 DNS 도 1.1.1.1, 1.0.0.1 입니다. 카페 등에서 로그인 화면(캡티브 포털)이 뜨지 않으면 이 파일을
# 잠시 치우고 `sudo systemctl reload NetworkManager` 합니다.
TERMINAL_DESKTOP=com.mitchellh.ghostty.desktop
TERMINAL_LIST="${XDG_CONFIG_HOME:-$HOME/.config}/xdg-terminals.list"
APPS_DIR=/usr/share/applications
editor_desktop() {
  local f
  for f in org.neovim.nvim.desktop nvim.desktop; do
    if [ -f "$APPS_DIR/$f" ]; then echo "$f"; return 0; fi
  done
  return 1
}
editor_types() { sed -n 's/^MimeType=//p' "$APPS_DIR/$1" | tr ';' ' '; }
editor_ok() {
  local want
  want=$(editor_desktop) && [ "$(xdg-mime query default text/plain 2>/dev/null)" = "$want" ]
}
terminal_ok() { [ "$(cat "$TERMINAL_LIST" 2>/dev/null)" = "$TERMINAL_DESKTOP" ]; }
kde_terminal_ok() { [ "$(kreadconfig6 --file kdeglobals --group General --key TerminalApplication 2>/dev/null)" = ghostty ]; }
AGENT_CONF="${XDG_CONFIG_HOME:-$HOME/.config}/environment.d/61-ssh-agent.conf"
AGENT_WANT='SSH_AUTH_SOCK=${XDG_RUNTIME_DIR}/ssh-agent.socket
SSH_ASKPASS=/usr/bin/ksshaskpass
SSH_ASKPASS_REQUIRE=prefer
SUDO_ASKPASS=/usr/bin/ksshaskpass'
agent_conf_ok() { [ "$(grep -v -E '^\s*(#|$)' "$AGENT_CONF" 2>/dev/null)" = "$AGENT_WANT" ]; }
ASKPASS_BIN="$HOME/.local/bin/ssh-askpass-session"
ASKPASS_WANT='#!/usr/bin/env bash
# settingfiles desktop.sh: ssh-agent 가 부르는 PIN, 암호 창. 화면 정보를 부르는 때에 읽어서, 에이전트가 Plasma 보다 먼저
# 떴어도 창이 뜹니다. 로그인한 Plasma 가 없으면 바로 실패합니다.
unset DISPLAY WAYLAND_DISPLAY
while IFS= read -r line; do
  case "$line" in DISPLAY=* | WAYLAND_DISPLAY=* | XAUTHORITY=* | XDG_CURRENT_DESKTOP=* | LANG=*) export "${line?}" ;; esac
done < <(systemctl --user show-environment)
[ -n "${WAYLAND_DISPLAY:-}${DISPLAY:-}" ] || exit 1
exec /usr/bin/ksshaskpass "$@"'
AGENT_DROPIN="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/ssh-agent.service.d/50-askpass.conf"
DROPIN_WANT='[Service]
Environment=DISPLAY=:0 SSH_ASKPASS=%h/.local/bin/ssh-askpass-session SSH_ASKPASS_REQUIRE=force'
askpass_ok() {
  [ -x "$ASKPASS_BIN" ] && [ "$(cat "$ASKPASS_BIN")" = "$ASKPASS_WANT" ] &&
    [ "$(grep -v -E '^\s*(#|$)' "$AGENT_DROPIN" 2>/dev/null)" = "$DROPIN_WANT" ]
}
# 돌고 있는 에이전트가 이 설정으로 떴는지. 안 떠 있으면 다음에 뜰 때 쓰므로 괜찮습니다.
askpass_live() {
  local t
  t=$(systemctl --user show -P ExecMainStartTimestamp ssh-agent.service 2>/dev/null)
  [ -z "$t" ] || [ "$(date -d "$t" +%s)" -ge "$(stat -c %Y "$AGENT_DROPIN" 2>/dev/null || echo 0)" ]
}
ASKPASS_TODO="ssh-agent 를 다시 띄워야 새 PIN 창 설정을 씀(다시 로그인하거나: systemctl --user restart ssh-agent.service && ssh-add ~/.ssh/id_ed25519. 올린 키가 내려가니 ssh 를 쓰는 작업이 없을 때)"
agent_on() { systemctl --user is-enabled -q ssh-agent.socket 2>/dev/null; }
DNS_CONF=/etc/NetworkManager/conf.d/50-settingfiles-dns.conf
DNS_WANT='[global-dns-domain-*]
servers=1.1.1.1,1.0.0.1,8.8.8.8'
dns_conf_ok() { [ "$(grep -v -E '^\s*(#|$)' "$DNS_CONF" 2>/dev/null)" = "$DNS_WANT" ]; }
gcr_off() { [ "$(systemctl --user is-enabled gcr-ssh-agent.socket 2>/dev/null)" = masked ] && ! systemctl --user is-active -q gcr-ssh-agent.socket 2>/dev/null; }
post() {
  enable_unit bluetooth.service
  if dns_conf_ok; then ok "DNS 고정(1.1.1.1, 1.0.0.1, 8.8.8.8)"; else
    printf '# settingfiles desktop.sh: DNS 고정(이 파일 머리의 DNS 절)\n%s\n' "$DNS_WANT" | as_root install -Dm644 /dev/stdin "$DNS_CONF"
    # 전역 DNS 는 설정을 다시 읽을 때 반영됩니다(SIGHUP). chroot 안에서는 다음 부팅부터.
    if ! in_chroot && systemctl is-active -q NetworkManager; then as_root systemctl reload NetworkManager; fi
    did "DNS 고정($DNS_CONF)"
  fi
  if [ "$(id -u)" -eq 0 ]; then todo "기본 편집기와 터미널은 첫 부팅 뒤 사용자로 다시 돌릴 때 정함"; return 0; fi
  local editor
  if editor_ok; then ok "기본 편집기 nvim"
  elif editor=$(editor_desktop); then
    # shellcheck disable=SC2046  # MIME 형식을 낱개 인자로
    xdg-mime default "$editor" $(editor_types "$editor")
    did "기본 편집기 nvim($editor, ~/.config/mimeapps.list)"
  else todo "$APPS_DIR 에 nvim 의 데스크톱 파일이 없음(기본 편집기를 못 정함)"; fi
  if terminal_ok; then ok "터미널 앱은 Ghostty(GTK)"; else
    mkdir -p "$(dirname "$TERMINAL_LIST")"
    printf '%s\n' "$TERMINAL_DESKTOP" > "$TERMINAL_LIST"
    did "터미널 앱은 Ghostty($TERMINAL_LIST)"
  fi
  if agent_on; then ok "ssh-agent.socket(OpenSSH 에이전트)"; else
    systemctl --user enable --now ssh-agent.socket
    did "ssh-agent.socket 켬"
  fi
  if gcr_off; then ok "gcr-ssh-agent 막힘(mask)"; else
    systemctl --user mask --now gcr-ssh-agent.socket gcr-ssh-agent.service
    did "gcr-ssh-agent mask(sk 키 서명을 거절함. GNOME 세션이 다시 켜지 못하게)"
  fi
  if agent_conf_ok; then ok "SSH_AUTH_SOCK, SSH_ASKPASS, SSH_ASKPASS_REQUIRE, SUDO_ASKPASS($AGENT_CONF)"; else
    mkdir -p "$(dirname "$AGENT_CONF")"
    printf '# settingfiles desktop.sh: OpenSSH 에이전트(FIDO2 sk 키)와 PIN, 암호를 묻는 창(터미널에서도)\n%s\n' "$AGENT_WANT" > "$AGENT_CONF"
    systemctl --user set-environment SSH_AUTH_SOCK="$XDG_RUNTIME_DIR/ssh-agent.socket" SSH_ASKPASS=/usr/bin/ksshaskpass SSH_ASKPASS_REQUIRE=prefer SUDO_ASKPASS=/usr/bin/ksshaskpass
    did "SSH_AUTH_SOCK, SSH_ASKPASS, SSH_ASKPASS_REQUIRE, SUDO_ASKPASS($AGENT_CONF, 새로 여는 앱부터. 이미 뜬 셸과 앱은 다시 열 때)"
  fi
  if askpass_ok; then ok "에이전트의 PIN 창($ASKPASS_BIN)"; else
    mkdir -p "$(dirname "$ASKPASS_BIN")" "$(dirname "$AGENT_DROPIN")"
    printf '%s\n' "$ASKPASS_WANT" > "$ASKPASS_BIN"
    chmod 755 "$ASKPASS_BIN"
    printf '# settingfiles desktop.sh: Plasma 보다 먼저 떠도 PIN 창을 띄우게 함\n%s\n' "$DROPIN_WANT" > "$AGENT_DROPIN"
    systemctl --user daemon-reload
    did "에이전트의 PIN 창($ASKPASS_BIN, $AGENT_DROPIN)"
  fi
  if ! askpass_live; then todo "$ASKPASS_TODO"; fi
  if command -v kwriteconfig6 >/dev/null; then
    if kde_terminal_ok; then ok "터미널 앱은 Ghostty(KDE)"; else
      kwriteconfig6 --notify --file kdeglobals --group General --key TerminalApplication ghostty
      did "터미널 앱은 Ghostty(kdeglobals TerminalApplication)"
    fi
  fi
}
check() {
  if systemctl is-enabled -q bluetooth.service 2>/dev/null; then ok bluetooth.service; else todo "bluetooth.service 꺼져 있음"; fi
  if dns_conf_ok; then ok "DNS 고정(1.1.1.1, 1.0.0.1, 8.8.8.8)"; else todo "$DNS_CONF 가 없거나 다름(DNS 고정)"; fi
  if editor_ok; then ok "기본 편집기 nvim"; else todo "기본 편집기가 nvim 이 아님"; fi
  if terminal_ok; then ok "터미널 앱은 Ghostty(GTK)"; else todo "터미널 앱 목록($TERMINAL_LIST)이 Ghostty 가 아님"; fi
  if agent_on; then ok "ssh-agent.socket(OpenSSH 에이전트)"; else todo "ssh-agent.socket 꺼져 있음"; fi
  if gcr_off; then ok "gcr-ssh-agent 막힘(mask)"; else todo "gcr-ssh-agent 가 mask 되지 않음(GNOME 세션이 다시 켜고 FIDO2 sk 키 서명을 거절함)"; fi
  if agent_conf_ok; then ok "SSH_AUTH_SOCK, SSH_ASKPASS, SSH_ASKPASS_REQUIRE, SUDO_ASKPASS($AGENT_CONF)"; else todo "$AGENT_CONF 가 다름"; fi
  if ! askpass_ok; then todo "$ASKPASS_BIN 이나 $AGENT_DROPIN 이 없거나 다름(에이전트의 PIN 창)"
  elif askpass_live; then ok "에이전트의 PIN 창($ASKPASS_BIN)"
  else todo "$ASKPASS_TODO"; fi
  if command -v kreadconfig6 >/dev/null; then
    if kde_terminal_ok; then ok "터미널 앱은 Ghostty(KDE)"; else todo "kdeglobals TerminalApplication 이 ghostty 가 아님"; fi
  fi
}
