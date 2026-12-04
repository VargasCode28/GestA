export function useLoginForm() {
  const email = ref('')
  const password = ref('')
  const acceptTerms = ref(false)
  const loading = ref(false)
  const errorMessage = ref('')
  const route = useRoute()
  const registeredMessage = computed(() =>
    route.query.registered === '1'
      ? 'Cuenta creada. Inicia sesión y acepta los términos para continuar.'
      : '',
  )

  async function handleLogin() {
    loading.value = true
    errorMessage.value = ''

    try {
      await $fetch('/api/auth/login', {
        method: 'POST',
        body: {
          email: email.value,
          password: password.value,
          acceptTerms: acceptTerms.value,
        },
      })

      await navigateTo('/tasks')
    }
    catch (error: any) {
      errorMessage.value =
        error?.data?.statusMessage
        || 'No se pudo iniciar sesión'
    }
    finally {
      loading.value = false
    }
  }

  return {
    email,
    password,
    acceptTerms,
    loading,
    errorMessage,
    registeredMessage,
    handleLogin,
  }
}
