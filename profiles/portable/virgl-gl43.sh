# settingfiles 의 portable 프로필이 ~/.config/plasma-workspace/env/ 에 두는 파일입니다(profiles/portable/virgl-gl43.sh).
# Plasma 가 로그인 때 읽어 세션 전체의 환경에 넣습니다.
# QEMU 가상 머신의 virgl(virtio-gpu 3D)이 OpenGL 4.3 의 기능을 모두 갖췄는데도 4.2 이하로 보일 때만 4.3, GLSL 430 으로 보이게
# 합니다. 아래 중 하나라도 아니면 아무것도 하지 않습니다.
# - virtio-gpu 장치가 있음(실제 기기로 부팅하면 여기서 끝남, eglinfo 도 돌리지 않음)
# - GL 드라이버가 virgl 임(드라이버가 iris, radeonsi 인 native context, 3D 없는 virtio-gpu 의 llvmpipe 는 건드리지 않음)
# - core profile 이 4.3 보다 낮음(호스트가 4.3 이상을 주면 낮추지 않음)
# - 4.3 의 확장이 모두 있음(호스트에 없는 기능을 있다고 속이지 않음)
_virgl_gl43() {
  for _d in /sys/bus/virtio/drivers/virtio_gpu/virtio*; do [ -e "$_d" ] || return 0; break; done
  command -v eglinfo >/dev/null 2>&1 || return 0
  _out=$(eglinfo -p surfaceless 2>/dev/null) || return 0
  printf '%s\n' "$_out" | grep -q '^OpenGL core profile renderer: virgl' || return 0
  _ver=$(printf '%s\n' "$_out" | sed -n 's/^OpenGL core profile version: \([0-9]*\.[0-9]*\).*/\1/p' | head -n 1)
  case $_ver in [123].*|4.[012]) ;; *) return 0 ;; esac
  _ext=$(printf '%s\n' "$_out" | sed -n '/^OpenGL core profile extensions:/,/^$/p')
  for _e in ARB_ES3_compatibility ARB_arrays_of_arrays ARB_clear_buffer_object ARB_compute_shader ARB_copy_image \
    ARB_explicit_uniform_location ARB_fragment_layer_viewport ARB_framebuffer_no_attachments ARB_internalformat_query2 \
    ARB_invalidate_subdata ARB_multi_draw_indirect ARB_program_interface_query ARB_robust_buffer_access_behavior \
    ARB_shader_image_size ARB_shader_storage_buffer_object ARB_stencil_texturing ARB_texture_buffer_range \
    ARB_texture_query_levels ARB_texture_storage_multisample ARB_texture_view ARB_vertex_attrib_binding KHR_debug; do
    printf '%s\n' "$_ext" | grep -qw "GL_$_e" || return 0
  done
  export MESA_GL_VERSION_OVERRIDE=4.3 MESA_GLSL_VERSION_OVERRIDE=430
}
_virgl_gl43
unset -f _virgl_gl43
unset _d _out _ver _ext _e
