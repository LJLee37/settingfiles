# LJTF 카드를 LJGaming 에서 가상 머신으로 켜기 (ljtf-vm)

작성: 2026-12-14, LJGaming 의 Claude Code. 컨트롤 노드 LJTF(microSD 카드, LUKS2, PORTABLE 설치)를 USB 리더로 이 기기에 꽂고,
재부팅 없이 QEMU/KVM 가상 머신으로 통째로 켜서 컨트롤 노드로 씁니다. 명령과 결과의 원본은 `~/waydroid-setup-log.md` 의
2026-12-14 두 항목입니다.

## 무엇을, 왜

- **가상 머신으로:** nspawn 컨테이너는 이 기기가 Wi-Fi 라 macvlan 을 못 쓰고, 호스트 네트워크를 같이 쓰면 NetworkManager,
  sshd, avahi 가 부딪칩니다. UID 도 같아 이 기기의 앱이 카드의 파일을 읽을 수 있습니다. 그래서 카드 전체를 QEMU/KVM 으로
  부팅합니다(OVMF 가 카드의 removable GRUB `\EFI\BOOT\BOOTX64.EFI` 를 찾음).
- **카드는 열지 않음:** 이 기기에서는 카드를 마운트하거나 잠금 해제하지 않고 블록 장치째 넘깁니다. LUKS 는 가상 머신 안의
  initramfs 가 FIDO2 토큰 PIN 으로 엽니다. 이 기기의 페이지 캐시에는 암호문만 남습니다.
- **메모리는 암호화되지 않음:** i5-14400F 에는 SEV, TDX, TME 가 없어 이 기기의 root 는 손님 메모리를 읽을 수 있습니다. 대신
  qemu 코어 덤프에 손님 메모리를 넣지 않고(`dump-guest-core=off`, `LimitCORE=0`), KSM 병합을 끕니다(`mem-merge=off`).
  이 기기의 스왑은 zram 뿐입니다.
- **토큰 하나를 옮겨 씀:** 토큰을 QEMU 모니터로 가상 머신과 이 기기 사이에 옮깁니다(`ljtf-vm token in|out`). USB 주소가
  그대로라 장치 권한도 남습니다.

## 처음 한 번

1. **패키지(root):**
   `sudo pacman -S --needed qemu-system-x86 qemu-ui-gtk qemu-hw-display-virtio-gpu qemu-hw-display-virtio-gpu-gl qemu-hw-display-virtio-vga qemu-hw-display-virtio-vga-gl qemu-hw-usb-host edk2-ovmf socat`
   - Arch 의 qemu-hw-display-virtio-vga 는 qemu-hw-display-virtio-gpu 를 의존성으로 두지 않습니다. 하나만 깔면 virtio-vga 를
     만들다 SEGV 가 납니다.
2. **`ljgaming/install.sh`:** `~/.local/bin/ljtf-vm` 을 이 저장소의 `ljgaming/ljtf-vm/ljtf-vm` 으로 링크하고, `~/.ssh/config`
   에 "settingfiles: ljtf-vm" 블록을 둡니다(아래 "ssh 와 herdr"). 패키지는 `--check` 에서 빠진 것만 알립니다.
3. **LJTF 쪽(가상 머신 안에서 한 번):**
   - sshd: LJTF 의 sshd 는 집 연결 목록에 든 NetworkManager 연결에서만 켜집니다(install-control-node.sh 12절). 가상 머신의
     네트워크 카드(MAC `52:54:00:4C:54:46`)에만 붙는 연결 `ljgaming-vm` 을 만들고, 그 UUID 를
     `/etc/control-node-sshd-networks` 에 넣습니다.
   - 화면: portable 프로필이 virgl 에서 OpenGL 4.3 으로 보이게 하는 스크립트를 둡니다(`profiles/portable.sh`, 아래 "화면").
4. **장치 권한(root, 꽂을 때마다):** 카드와 토큰의 장치 파일에 사용자 읽기 쓰기 ACL 이 필요합니다. `ljtf-vm check` 가
   없을 때 돌릴 명령(`sudo -A setfacl -m u:$USER:rw <장치>`)을 알려 줍니다. 장치를 뽑았다 꽂으면 ACL 은 사라집니다.

## 쓰는 법

- `ljtf-vm check`: qemu, kvm, 카드(partlabel ljtf-efi, ljtf-vault, ljtf-root 와 `hosts/ljtf.env` 의 DISK_BYTES), 토큰, 권한을 봅니다.
- `ljtf-vm start --token`: 토큰을 넘긴 채 켭니다. QEMU 창에서 LUKS 의 토큰 PIN 을 넣고 Plasma 에 로그인합니다.
  카드를 이 기기에서 마운트했거나 잠금 해제했으면 켜지 않습니다.
- `ljtf-vm token out` / `ljtf-vm token in`: 토큰을 이 기기로 되돌리기, 가상 머신으로 넘기기. 가상 머신에 넘긴 동안에는 이 기기의
  sudo, polkit, 커밋 서명, ssh 가 그 토큰으로 되지 않습니다(sudo 는 비밀번호가 틀린 것처럼 보임).
- `ljtf-vm stop`: 손님에 ACPI 종료를 요청합니다. `ljtf-vm status` 가 "꺼짐" 이 된 뒤 카드를 뺍니다. 가상 머신이 꺼지면 토큰은
  저절로 이 기기로 돌아옵니다.
- `ljtf-vm key ctrl-alt-f3`: 키를 가상 머신에 바로 보냅니다(텍스트 콘솔. Plasma 세션은 `ctrl-alt-f2`).
- QEMU 창에서 Ctrl+Alt+G 로 입력을 잡는 동안에는 Alt+Tab 같은 단축키도 손님으로 갑니다(KWin 이
  keyboard-shortcuts-inhibit 를 지원). 잡지 않으면 이 기기의 KWin 이 가져갑니다.

## ssh 와 herdr

- **"settingfiles: ljtf-vm" 블록:** ljtf-qemu 프로세스가 도는 동안 `ssh ljtf` 를 `127.0.0.1:2222` 로 돌리고, `HostKeyAlias
  ljtf.local` 로 known_hosts 의 LJTF 호스트 키를 그대로 씁니다. ssh 는 키워드마다 처음 본 값을 쓰므로 이 블록은 키와 사용자를
  정하는 "Host ljtf" 블록(기기마다 손으로 둔 것)보다 위에 있어야 합니다. install.sh 는 블록이 없으면 파일 맨 앞에 넣습니다.
- **들어오는 길은 하나:** 네트워크는 QEMU 사용자 모드(slirp)이고, 들어오는 것은 이 기기의 `127.0.0.1:2222` -> 손님 22 뿐입니다.
  손님에게는 10.0.2.2 출발로 보여 LJTF 의 authorized_keys `from=` 과 nftables 의 사설 대역 규칙을 통과합니다. 손님에서 이 기기는
  10.0.2.2 입니다.
- **herdr:** 토큰을 이 기기에 둔 채 herdr 가 다시 붙게 하고(PIN, 터치), 붙은 뒤 토큰을 넘기면 연결이 그대로 남습니다.
  `herdr machine status` 가 "remote Herdr server is stopped" 면 손님 안의 herdr 서버가 꺼진 것이라 손님에서 herdr 를 켭니다.
- **손님 명령을 복사 없이:** 토큰을 이 기기로 꺼내 공유 연결을 연 뒤 토큰을 돌려보내면, 그 뒤로는 터치 없이 이 기기에서 손님
  명령을 돌릴 수 있습니다.
  ```
  ssh -fN -o ControlMaster=yes -o ControlPath=$XDG_RUNTIME_DIR/ljtf-vm/ssh-%C -o ControlPersist=yes ljtf
  ssh -o ControlPath=$XDG_RUNTIME_DIR/ljtf-vm/ssh-%C ljtf '<명령>'
  ```
  가상 머신이 꺼지면 연결도 사라집니다. 열려 있는 동안은 이 기기에서 같은 사용자로 도는 프로그램도 터치 없이 LJTF 에 명령을
  보낼 수 있습니다(herdr 연결이 열려 있을 때와 같은 수준). 바로 닫기: `ssh -o ControlPath=... -O exit ljtf`.
- **클립보드는 붙이지 않음:** QEMU GTK 창은 `qemu-vdagent` 로 클립보드를 나눌 수 있지만(손님은 spice-vdagent), 손님에서 복사한
  것이 이 기기의 Plasma 클립보드 기록(Klipper, 디스크)에 남아 쓰지 않습니다. 위의 ssh 로 대신합니다.

## 화면 (`LJTF_VM_GPU`)

| 값 | QEMU 장치 | 손님 OpenGL | 손님 Vulkan |
|---|---|---|---|
| `gl`(기본) | virtio-vga-gl, GTK gl=on | virgl(호스트 GPU), 4.3 으로 보이게 함 | 없음 |
| `venus` | 위에 blob, venus, hostmem=4G, 공유 memfd 메모리 | `gl` 과 같음 | venus(호스트 GPU), 창은 `MESA_VK_WSI_DEBUG=sw` 일 때만 정상 |
| `plain` | virtio-vga | llvmpipe(CPU) | 없음 |
| `vga` | 표준 VGA 1920x1080 | llvmpipe(CPU) | 없음 |

- **OpenGL 4.3:** virgl 은 4.3 의 확장을 모두 갖췄는데 GLSL 을 420 으로 내보여 4.2 로 보이고, 4.3 을 요구하는 Ghostty 1.4 가 EGL
  BadMatch 로 뜨지 않습니다. LJTF 의 portable 프로필이 둔 `~/.config/plasma-workspace/env/60-virgl-gl43.sh` 가 virgl 이 4.3 보다
  낮게 보이고 4.3 확장이 모두 있을 때만 `MESA_GL_VERSION_OVERRIDE=4.3`, `MESA_GLSL_VERSION_OVERRIDE=430` 을 줍니다.
- **venus 는 Vulkan 이 필요할 때만:** 손님에 vulkan-virtio 가 있어야 합니다. 이 기기(NVIDIA)에서는 Vulkan 장치가 RTX 2080 으로
  잡히지만 창 화면이 지직거립니다. Zink(Vulkan 위의 GL 4.6)도 DMABUF 를 내보내지 못해 Ghostty 화면이 지직거려 쓰지 않습니다.
  venus 일 때는 QEMU seccomp 를 기본값(`-sandbox on,obsolete=deny`)으로 낮춥니다. `elevateprivileges=deny` 가 virglrenderer 의
  렌더 서버(fork 한 자식)의 setpgid 를 막아 SIGSYS 로 죽였기 때문입니다.

## 시행착오

- **virtio-vga 로 켜자 SEGV:** 위 "처음 한 번" 1 의 모듈 의존성. 백트레이스는 `virtio_instance_init_common` -> `error_prepend`.
- **가상 머신 전체가 멈칫거림:** `cache=none,aio=native` 에서는 USB 2.0 리더의 큐(깊이 1)가 차면 io_submit 이 QEMU 메인
  루프를 막아 입력과 화면까지 멈췄습니다. `-object iothread` 와 `aio=threads,cache=writeback` 으로 바꿨습니다. 손님의 flush 는
  그대로 fdatasync 됩니다. 처음 읽는 블록은 여전히 카드 속도입니다.
- **손님 마우스가 멈춤:** q35 의 vmport 기본값으로 손님 커널이 vmmouse 를 켜면, QEMU 가 마우스 입력을 USB 태블릿 대신 그리로
  보냅니다. 그 자리에서는 모니터의 `mouse_set <태블릿 번호>`(`info mice`)로 풀고, ljtf-vm 은 `vmport=off` 로 켭니다.
- **venus 의 Vulkan 이 안 됨:** 위의 seccomp. 확인은 `journalctl -k | grep type=1326` 의 syscall 번호(109 는 setpgid)와
  `pgrep -a virgl_render` 입니다.
- **켤 때마다 DrKonqi 가 bwrap 충돌(SIGSYS)을 알림:** 무해합니다. GTK 화면이 그림을 읽을 때 glycin(2.2.6)이 로더를 bwrap 으로
  가두려 하는데, bwrap 이 QEMU 의 seccomp 를 물려받아 mount(syscall 165)가 막혀 죽습니다. glycin 은 bwrap 없이 읽고 가상 머신은
  그대로 돕니다. 알림을 없애려고 `-sandbox` 를 빼지 않습니다.
- **Zink 의 Ghostty 화면이 지직거림:** Zink 는 DMABUF 내보내기가 성공을 돌려주는데 fd 가 -1 이라 Ghostty 가 CPU 읽기로 갑니다.
  llvmpipe 에서 `/dev/udmabuf` 를 가려 같은 CPU 경로로 떨어뜨리면 지직거리지 않아, Ghostty 가 아니라 Zink(venus)에서 읽는
  쪽의 문제로 봤습니다.

## 되돌리기

- `rm ~/.local/bin/ljtf-vm`, `~/.ssh/config` 의 "settingfiles: ljtf-vm" 블록 지우기(install.sh 가 바꿀 때 남긴 백업
  `~/.ssh/config.bak-ljtf-vm-*`), `~/.local/share/ljtf-vm`(가상 머신의 UEFI 변수) 지우기.
- 패키지: 다른 데 쓰지 않으면 `sudo pacman -Rs qemu-ui-gtk qemu-hw-display-virtio-gpu qemu-hw-display-virtio-gpu-gl
  qemu-hw-display-virtio-vga qemu-hw-display-virtio-vga-gl qemu-hw-usb-host`. qemu-system-x86 은 다른 앱의 의존성일 수 있습니다.
- LJTF 쪽: NetworkManager 연결 `ljgaming-vm` 과 `/etc/control-node-sshd-networks` 의 그 UUID 줄.
