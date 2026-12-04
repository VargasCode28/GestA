export function useAppIntro() {
  const showIntro = ref(false)
  const introFinished = ref(false)

  function finishIntro() {
    showIntro.value = false
    introFinished.value = true
  }

  onMounted(() => {
    showIntro.value = true
  })

  return { showIntro, introFinished, finishIntro }
}
