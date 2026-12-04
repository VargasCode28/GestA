<template>
  <section
    class="intro-overlay"
    :class="{ 'intro-overlay--leaving': isLeaving }"
    aria-label="Introducción de GestA"
  >
    <div class="intro-content">
      <div class="intro-mark">
        <svg class="intro-orbits" viewBox="0 0 360 360" aria-hidden="true">
          <defs>
            <linearGradient id="intro-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#51d1ed" />
              <stop offset="100%" stop-color="#8d75ff" />
            </linearGradient>
          </defs>
          <circle class="intro-orbit intro-orbit--outer" cx="180" cy="180" r="151" />
          <circle class="intro-orbit intro-orbit--inner" cx="180" cy="180" r="126" />
          <path class="intro-orbit-path" d="M56 207c22-85 82-139 157-151" />
        </svg>
        <span class="intro-comet" aria-hidden="true" />
        <span class="intro-spark" aria-hidden="true">✦</span>
        <img
          class="intro-logo"
          src="/gesta-logo.png"
          alt="GestA"
          width="768"
          height="768"
        >
      </div>

      <p class="intro-overline">GESTIONA CON INTELIGENCIA</p>
      <h1 class="intro-title">Orden para<br>seguir avanzando<span>.</span></h1>
      <p class="intro-caption">Un espacio para tus ideas y todo lo que viene.</p>
      <div class="intro-progress" aria-hidden="true"><span /></div>
    </div>
  </section>
</template>

<script setup lang="ts">
const emit = defineEmits<{
  finish: []
}>()

const { isLeaving, dismiss } = useBrandIntro(() => emit('finish'))
</script>
