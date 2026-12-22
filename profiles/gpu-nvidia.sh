# gpu-nvidia 프로필 설정(2026-11-19 nvidia 에서 이름을 바꿈). install-profile.sh 가 source 합니다.
# - Turing 보다 오래된 NVIDIA GPU(Volta, Pascal, Maxwell 과 그 전)에서는 nouveau 를 쓰게 하는 udev 규칙
#   (profiles/gpu-nvidia/61-settingfiles-nouveau-pre-turing.rules)을 둡니다(2026-12-22, 사용자 결정). LJTF 카드를 GTX 1060
#   데스크톱에 꽂아 켰더니 nvidia-open 620 이 "GSP 가 없다"며 붙지 않고 nvidia-utils 가 nouveau 를 막아, 드라이버 없이
#   simpledrm 1024x768 로 떴습니다(모니터 EDID 도 못 읽음).
#   규칙은 PCI 장치 번호 0x1e00 미만인 NVIDIA 디스플레이 장치에서만 modprobe 명령으로 nouveau 를 이름으로 부릅니다. blacklist 는
#   별칭으로 자동으로 부르는 것과 udev 의 kmod builtin(modprobe -b 처럼 blacklist 를 따름)을 막지만, modprobe 명령으로 이름을
#   부르는 것은 막지 않습니다. 처음 판(같은 날)은 kmod builtin 을 써서 조용히 막혔습니다(막힌 기록은 디버그 수준이라 journal 에 없음).
#   Turing 이후 GPU 와 NVIDIA 가 없는 기기에서는 아무 일도 하지 않습니다.
#   nouveau 는 Pascal 의 클럭을 올리지 못해 3D 성능은 낮습니다. 성능이 필요하면 nvidia-580xx-dkms(AUR)가 길입니다(Arch 위키 NVIDIA).
#   다음 부팅부터 적용됩니다. 되돌리려면 /etc/udev/rules.d/61-settingfiles-nouveau-pre-turing.rules 를 지웁니다.
NOUVEAU_SRC=profiles/gpu-nvidia/61-settingfiles-nouveau-pre-turing.rules
NOUVEAU_RULE=/etc/udev/rules.d/61-settingfiles-nouveau-pre-turing.rules
nouveau_rule_ok() { cmp -s "$NOUVEAU_SRC" "$NOUVEAU_RULE"; }
pre() { enable_multilib; }
post() {
  if nouveau_rule_ok; then ok "오래된 NVIDIA 용 nouveau 규칙($NOUVEAU_RULE)"; else
    as_root install -Dm644 "$NOUVEAU_SRC" "$NOUVEAU_RULE"
    # 규칙은 장치가 붙을 때(부팅) 적용됩니다. chroot 안에서는 udev 가 돌지 않으므로 다시 읽게 하지 않습니다.
    if ! in_chroot; then as_root udevadm control --reload; fi
    did "오래된 NVIDIA 용 nouveau 규칙($NOUVEAU_RULE, 다음 부팅부터)"
  fi
}
check() {
  if nouveau_rule_ok; then ok "오래된 NVIDIA 용 nouveau 규칙"; else todo "$NOUVEAU_RULE 가 없거나 다름(Turing 이전 NVIDIA 에서 nouveau)"; fi
}
