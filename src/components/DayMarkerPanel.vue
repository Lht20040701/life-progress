<script setup lang="ts">
import { useLifeProgress } from '../composables/useLifeProgress';

const {
  selectedDayCell,
  specialDescriptionDraft,
  specialEmojiDraft,
  specialColorDraft,
  specialColorEnabled,
  selectedDecorationMessage,
  saveSelectedDecoration,
  clearSelectedDecoration,
} = useLifeProgress();
</script>

<template>
  <section class="photo-panel">
    <div class="section-head">
      <div>
        <p class="eyebrow">Marker</p>
        <h2>当天标记</h2>
      </div>
      <p class="section-head__note">给这一天补独立备注、专属颜色，或者直接换成 emoji。</p>
    </div>

    <div class="photo-card">
      <template v-if="selectedDayCell">
        <label class="field field--textarea">
          <span class="field__label">当天备注</span>
          <textarea
            v-model.trim="specialDescriptionDraft"
            rows="3"
            maxlength="140"
            placeholder="例如：第一次搬家、毕业、转折点、值得纪念的一天"
          ></textarea>
        </label>

        <div class="marker-grid">
          <label class="field field--compact">
            <span class="field__label">Emoji</span>
            <input v-model.trim="specialEmojiDraft" maxlength="8" placeholder="例如 🎂 ✈️ 🌟" />
          </label>

          <label class="field field--compact">
            <span class="field__label">专属颜色</span>
            <input v-model="specialColorDraft" class="color-picker" type="color" :disabled="!specialColorEnabled" />
          </label>
        </div>

        <label class="toggle">
          <input v-model="specialColorEnabled" type="checkbox" />
          <span>启用专属颜色覆盖当天默认颜色</span>
        </label>

        <div class="sidebar__actions sidebar__actions--compact">
          <button class="ghost-button ghost-button--accent" type="button" @click="saveSelectedDecoration">
            保存当天标记
          </button>
          <button class="ghost-button" type="button" @click="clearSelectedDecoration">清空当天标记</button>
        </div>

        <p v-if="selectedDecorationMessage" class="photo-card__feedback">{{ selectedDecorationMessage }}</p>
      </template>

      <template v-else>
        <div class="photo-preview photo-preview--empty">先点右侧任意一天，再给这一天添加特殊标记。</div>
      </template>
    </div>
  </section>
</template>
