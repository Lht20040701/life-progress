<script setup lang="ts">
import { useLifeProgress } from '../composables/useLifeProgress';

const { lightboxImageUrl, lightboxDate, lightboxDescription, lightboxSpecialDescription, closeLightbox } = useLifeProgress();
</script>

<template>
  <div v-if="lightboxImageUrl" class="lightbox" role="dialog" aria-modal="true" @click.self="closeLightbox">
    <button type="button" class="lightbox__close" aria-label="关闭大图" @click="closeLightbox">关闭</button>
    <figure class="lightbox__figure">
      <img :src="lightboxImageUrl" :alt="`${lightboxDate} 大图预览`" />
      <figcaption>
        <strong>{{ lightboxDate }}</strong>
        <span v-if="lightboxDescription">图片描述：{{ lightboxDescription }}</span>
        <span v-if="lightboxSpecialDescription">当天备注：{{ lightboxSpecialDescription }}</span>
      </figcaption>
    </figure>
  </div>
</template>
