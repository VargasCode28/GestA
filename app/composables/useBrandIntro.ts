export function useBrandIntro(onFinish: () => void) {
  const isLeaving = ref(false)
  let introTimer: ReturnType<typeof setTimeout> | undefined
  let finishTimer: ReturnType<typeof setTimeout> | undefined

  function dismiss() {
    if (isLeaving.value) return

    isLeaving.value = true
    finishTimer = setTimeout(onFinish, 550)
  }

  onMounted(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    introTimer = setTimeout(dismiss, reducedMotion ? 0 : 2450)
  })

  onUnmounted(() => {
    if (introTimer) clearTimeout(introTimer)
    if (finishTimer) clearTimeout(finishTimer)
  })

  return { isLeaving, dismiss }
}
