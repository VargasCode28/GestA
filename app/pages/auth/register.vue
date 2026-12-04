<template>
  <main class="auth-page auth-page--register">
    <section class="auth-layout" aria-label="Crear cuenta en GestA">
      <aside class="auth-brand">
        <div class="auth-brand-top">
          <img class="auth-brand-logo" src="/gesta-logo.png" alt="GestA, gestiona con inteligencia">
          <p class="auth-brand-code">MÉTODO PERSONAL<br>PARA TUS DÍAS</p>
        </div>
        <div class="auth-brand-copy">
          <p class="auth-brand-overline">UN ESPACIO PROPIO</p>
          <h2>Haz sitio<br>a lo importante.</h2>
          <p>Crea tu cuenta y empieza a convertir el ruido de la cabeza en pasos concretos.</p>
        </div>
      </aside>

      <div class="auth-content">
        <form class="auth-form" @submit.prevent="handleRegister">
          <p class="auth-eyebrow">TU PERFIL</p>
          <h1>Empieza por ti.</h1>
          <p class="auth-description">Crea tu acceso personal a GestA.</p>

          <div class="form-fields">
            <div class="form-field">
              <label for="name">Nombre</label>
              <input
                id="name"
                v-model="name"
                name="name"
                type="text"
                placeholder="Cómo te llamas"
                autocomplete="name"
                required
              >
            </div>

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
                placeholder="Mínimo 8 caracteres"
                autocomplete="new-password"
                minlength="8"
                required
              >
            </div>

            <div class="form-field">
              <label for="confirmPassword">Confirmar contraseña</label>
              <input
                id="confirmPassword"
                v-model="confirmPassword"
                name="confirmPassword"
                type="password"
                placeholder="Repite tu contraseña"
                autocomplete="new-password"
                minlength="8"
                required
              >
            </div>
          </div>

          <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>

          <button class="auth-submit" type="submit" :disabled="loading">
            {{ loading ? 'Creando cuenta...' : 'Crear cuenta' }}
          </button>

          <p class="auth-switch">
            ¿Ya tienes cuenta?
            <NuxtLink to="/auth/login">Iniciar sesión</NuxtLink>
          </p>
        </form>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
const {
  name,
  email,
  password,
  confirmPassword,
  loading,
  errorMessage,
  handleRegister,
} = useRegisterForm()
</script>
