export function useRegisterForm() {
  const name = ref('')
  const email = ref('')
  const password = ref('')
  const confirmPassword = ref('')
  const loading = ref(false)
  const errorMessage = ref('')

  async function handleRegister() {
    if (password.value !== confirmPassword.value) {
      errorMessage.value = 'Las contraseñas no coinciden'
      return
    }

    loading.value = true
    errorMessage.value = ''

    try {
      await $fetch('/api/auth/register', {
        method: 'POST',
        body: {
          name: name.value,
          email: email.value,
          password: password.value,
        },
      })

      await navigateTo('/auth/login?registered=1')
    }
    catch (error: any) {
      errorMessage.value =
        error?.data?.statusMessage
        || 'No se pudo crear la cuenta'
    }
    finally {
      loading.value = false
    }
  }

  return {
    name,
    email,
    password,
    confirmPassword,
    loading,
    errorMessage,
    handleRegister,
  }
}
