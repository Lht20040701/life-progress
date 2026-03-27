<script setup lang="ts">
import DayWall from './components/DayWall.vue';
import ImageLightbox from './components/ImageLightbox.vue';
import LifeSidebar from './components/LifeSidebar.vue';
import { provideLifeProgress } from './composables/useLifeProgress';
import './styles/app.css';

provideLifeProgress();
</script>

<template>
  <div class="app-shell">
    <div class="ambient ambient--left"></div>
    <div class="ambient ambient--right"></div>

    <section class="workspace panel">
      <LifeSidebar />
      <div class="divider" aria-hidden="true"></div>
      <DayWall />
    </section>

    <ImageLightbox />
  </div>
</template>
