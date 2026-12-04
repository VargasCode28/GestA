

<template>
  <div :class="{ 'intro-finished': introFinished }">
    <NuxtRouteAnnouncer />
    <NuxtPage />
    <GeminiAssistant />
    <BrandIntro
      v-if="showIntro"
      @finish="finishIntro"
    />
  </div>
  
</template>

<script setup lang="ts">
const { showIntro, introFinished, finishIntro } = useAppIntro()
</script>
