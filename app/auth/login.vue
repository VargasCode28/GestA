<template>
  <main class="auth-page auth-page--login">
    <section class="auth-layout" aria-label="Acceso a GestA">
      <aside class="auth-brand">
        <div class="auth-brand-top">
          <img class="auth-brand-logo" src="/gesta-logo.png" alt="GestA, gestiona con inteligencia">
          <p class="auth-brand-code">MÉTODO PERSONAL<br>PARA TUS DÍAS</p>
        </div>
        <div class="auth-brand-copy">
          <p class="auth-brand-overline">ORDEN · FOCO · AVANCE</p>
          <h2>Una cosa<br>a la vez.</h2>
          <p>GestA pone tus pendientes en su sitio para que puedas dedicarte a lo que sigue.</p>
        </div>
      </aside>

      <div class="auth-content">
        <form class="auth-form" @submit.prevent="handleLogin">
          <p class="auth-eyebrow">ACCESO A TU ESPACIO</p>
          <h1>Retoma el hilo.</h1>
          <p class="auth-description">Vuelve a donde dejaste tus ideas y pendientes.</p>
          <p v-if="registeredMessage" class="auth-success" role="status">
            {{ registeredMessage }}
          </p>

          <div class="form-fields">
            <div class="form-field">
              <label for="email">Correo electrónico</label>
              <input
                id="email"
                v-model="email"
                name="email"
                type="email"
                placeholder="nombre@correo.com"
                autocomplete="email"
                required
              >
            </div>

            <div class="form-field">
              <label for="password">Contraseña</label>
              <input
                id="password"
                v-model="password"
                name="password"
                type="password"
                placeholder="Tu contraseña"
                autocomplete="current-password"
                minlength="8"
                required
              >
            </div>
          </div>

          <div class="terms-consent">
            <input
              id="acceptTerms"
              v-model="acceptTerms"
              name="acceptTerms"
              type="checkbox"
              required
            >
            <label for="acceptTerms">
              Acepto los <NuxtLink to="/terms" target="_blank" rel="noopener noreferrer">términos y condiciones</NuxtLink>.
            </label>
          </div>

          <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>

          <button class="auth-submit" type="submit" :disabled="loading">
            {{ loading ? 'Iniciando sesión...' : 'Iniciar sesión' }}
          </button>

          <p class="auth-switch">
            ¿Aún no tienes cuenta?
            <NuxtLink to="/auth/register">Crear cuenta</NuxtLink>
          </p>
          <p class="auth-copyright">© GestA. Todos los derechos reservados.</p>
        </form>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
const {
  email,
  password,
  acceptTerms,
  loading,
  errorMessage,
  registeredMessage,
  handleLogin,
} = useLoginForm()
</script>
