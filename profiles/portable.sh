# portable 프로필 설정(2026-11-19). TF 카드나 USB 처럼 느리고 쓰기 수명이 짧은 저장장치에서 도는 기기용입니다.
# - KDE 의 파일 색인기 Baloo 를 끕니다. Plasma 첫 로그인에 홈 전체의 내용을 색인하며 색인 파일에 계속 써서, LJTF(USB 리더의
#   TF 카드)에서는 카드에 초당 약 4 MiB 를 쉬지 않고 쓰는 동안 앱과 메뉴가 굼떴습니다. 이미 만든 색인
#   (~/.local/share/baloo)은 지우지 않습니다(사용자 결정). 파일 이름 검색은 Dolphin 에서 색인 없이도 됩니다.
#   다시 켜려면 balooctl6 enable.
# - QEMU 가상 머신으로 켰을 때를 위한 Plasma 세션 시작 스크립트(profiles/portable/virgl-gl43.sh)를 둡니다(2026-12-14, LJTF 카드를
#   다른 기기에서 가상 머신으로 켬). virtio-gpu 의 virgl 은 OpenGL 4.3 의 확장을 모두 갖췄는데 GLSL 을 420 으로 내보여 4.2 로
#   보이고(NVIDIA 호스트에서 확인), 4.3 을 요구하는 Ghostty 1.4 가 "failed to create EGL context err=error.BadMatch" 로 뜨지
#   않습니다. 그래서 GL 드라이버가 virgl 이고 4.3 보다 낮게 보이며 4.3 의 확장이 모두 있을 때만 MESA_GL_VERSION_OVERRIDE=4.3,
#   MESA_GLSL_VERSION_OVERRIDE=430 을 줍니다(조건은 스크립트 머리말). 판단에 쓰는 eglinfo(mesa-utils)는 plasma 프로필의
#   plasma-disks -> kinfocenter 의 의존성으로 들어옵니다. 없으면 스크립트는 아무것도 하지 않습니다. 실제 기기, 4.3 이상을
#   주는 호스트, native context(iris, radeonsi), 3D 없는 virtio-gpu(llvmpipe)에서는 아무것도 하지 않습니다.
#   venus 와 Zink(GL 4.6)로도 Ghostty 는 뜨지만 NVIDIA 호스트에서는 화면이 지직거려 쓰지 않습니다(Zink 가 DMABUF 를 내보내지
#   못해 CPU 읽기로 감).
#   다음 로그인부터 적용됩니다. 되돌리려면 ~/.config/plasma-workspace/env/60-virgl-gl43.sh 를 지웁니다.
# - 사용자 설정이라 root(설치 중 chroot)에서는 건너뜁니다.
VIRGL_SRC=profiles/portable/virgl-gl43.sh
VIRGL_ENV="${XDG_CONFIG_HOME:-$HOME/.config}/plasma-workspace/env/60-virgl-gl43.sh"
baloo_off() { [ "$(kreadconfig6 --file baloofilerc --group 'Basic Settings' --key 'Indexing-Enabled' 2>/dev/null)" = false ]; }
virgl_env_ok() { cmp -s "$VIRGL_SRC" "$VIRGL_ENV"; }
post() {
  if [ "$(id -u)" -eq 0 ]; then todo "Baloo 끄기와 가상 머신 GL 스크립트는 첫 부팅 뒤 사용자로 다시 돌릴 때 함"; return 0; fi
  if ! command -v balooctl6 >/dev/null; then ok "Baloo 없음(Plasma 를 깔지 않음)"
  elif baloo_off; then ok "Baloo 꺼짐"
  else
    balooctl6 disable >/dev/null
    did "Baloo 끔(이미 만든 색인은 그대로 둠)"
  fi
  if virgl_env_ok; then ok "가상 머신 GL 스크립트($VIRGL_ENV)"; else
    mkdir -p "$(dirname "$VIRGL_ENV")"
    cp "$VIRGL_SRC" "$VIRGL_ENV"
    did "가상 머신 GL 스크립트($VIRGL_ENV, 다음 로그인부터)"
  fi
}
check() {
  if [ "$(id -u)" -eq 0 ]; then todo "Baloo 와 가상 머신 GL 스크립트는 사용자로 돌려 확인함"; return 0; fi
  if ! command -v balooctl6 >/dev/null; then ok "Baloo 없음(Plasma 를 깔지 않음)"
  elif baloo_off; then ok "Baloo 꺼짐"
  else todo "Baloo 켜져 있음(느린 저장장치에 색인을 씀)"
  fi
  if virgl_env_ok; then ok "가상 머신 GL 스크립트"; else todo "$VIRGL_ENV 없음이나 다름"; fi
}
