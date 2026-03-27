<script setup lang="ts">
import { ref } from 'vue';
import { useLifeProgress } from '../composables/useLifeProgress';

const {
  selectedDayCell,
  selectedImageUrl,
  selectedImageMessage,
  imageBusy,
  descriptionDraft,
  handleImageFile,
  removeSelectedImage,
  saveSelectedDescription,
  openLightbox,
} = useLifeProgress();

const fileInput = ref<HTMLInputElement | null>(null);

function openImagePicker() {
  if (!selectedDayCell.value || imageBusy.value) {
    return;
  }

  fileInput.value?.click();
}

async function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];

  if (!file) {
    target.value = '';
    return;
  }

  await handleImageFile(file);
  target.value = '';
}
</script>

<template>
  <section class="photo-panel">
    <div class="section-head">
      <div>
        <p class="eyebrow">Photo</p>
        <h2>当天图片</h2>
      </div>
      <p class="section-head__note">先点右侧某个方块，再上传或替换。</p>
    </div>

    <div class="photo-card">
      <template v-if="selectedDayCell">
        <div class="photo-card__meta">
          <div>
            <p class="photo-card__date">{{ selectedDayCell.date }}</p>
            <p class="photo-card__caption">{{ selectedDayCell.periodLabel ?? '未归类' }}</p>
          </div>
          <span class="photo-chip" :class="{ 'photo-chip--filled': selectedImageUrl }">
            {{ selectedImageUrl ? '已绑定图片' : '暂无图片' }}
          </span>
        </div>

        <button
          v-if="selectedImageUrl"
          type="button"
          class="photo-preview photo-preview--button"
          @click="openLightbox(selectedDayCell.date)"
        >
          <img :src="selectedImageUrl" :alt="`${selectedDayCell.date} 图片`" />
          <span class="photo-preview__hint">点击查看大图</span>
        </button>

        <div v-else class="photo-preview photo-preview--empty">
          这一天还没有图片，上传一张之后，右侧对应方块会变成放大的缩略图。
        </div>

        <div class="sidebar__actions sidebar__actions--compact">
          <button class="ghost-button ghost-button--accent" type="button" :disabled="imageBusy" @click="openImagePicker">
            {{ selectedImageUrl ? '替换图片' : '上传图片' }}
          </button>
          <button class="ghost-button" type="button" :disabled="!selectedImageUrl || imageBusy" @click="removeSelectedImage">
            删除图片
          </button>
        </div>

        <label class="field field--textarea" :class="{ 'field--disabled': !selectedImageUrl }">
          <span class="field__label">图片描述</span>
          <textarea
            v-model.trim="descriptionDraft"
            rows="3"
            maxlength="140"
            :disabled="!selectedImageUrl || imageBusy"
            placeholder="给这一天写一句说明、地点、心情或发生的事"
          ></textarea>
        </label>

        <div class="sidebar__actions sidebar__actions--compact">
          <button class="ghost-button" type="button" :disabled="!selectedImageUrl || imageBusy" @click="saveSelectedDescription">
            保存描述
          </button>
        </div>
      </template>

      <template v-else>
        <div class="photo-preview photo-preview--empty">先点右侧任意一天，再给这一天绑定一张图片。</div>
      </template>

      <input ref="fileInput" class="visually-hidden" type="file" accept="image/*" @change="handleFileChange" />
      <p v-if="selectedImageMessage" class="photo-card__feedback">{{ selectedImageMessage }}</p>
    </div>
  </section>
</template>
