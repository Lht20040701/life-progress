<script setup lang="ts">
import { useLifeProgress } from '../composables/useLifeProgress';

const { periodCards, stateLabelMap, removePeriod } = useLifeProgress();
</script>

<template>
  <section class="periods">
    <div class="section-head">
      <div>
        <p class="eyebrow">Periods</p>
        <h2>时间段列表</h2>
      </div>
      <p class="section-head__note">直接在列表里增删改查。</p>
    </div>

    <div class="period-list">
      <article
        v-for="entry in periodCards"
        :key="entry.period.id"
        class="period-card"
        :class="`period-card--${entry.state}`"
        :style="{ '--period-color': entry.period.color }"
      >
        <div class="period-card__top">
          <input v-model.trim="entry.period.label" class="period-card__title" maxlength="24" />
          <button class="text-button" type="button" @click="removePeriod(entry.period.id)">删除</button>
        </div>

        <div class="period-card__fields">
          <label class="field field--compact">
            <span class="field__label">开始</span>
            <input v-model="entry.period.startDate" type="date" />
          </label>

          <label class="field field--compact">
            <span class="field__label">结束</span>
            <input v-model="entry.period.endDate" type="date" />
          </label>

          <label class="field field--compact field--color">
            <span class="field__label">颜色</span>
            <input v-model="entry.period.color" class="color-picker" type="color" />
          </label>
        </div>

        <div class="period-card__meta">
          <span>{{ stateLabelMap[entry.state] }}</span>
          <span>已覆盖 {{ entry.coveredDays }} 天</span>
        </div>
      </article>
    </div>
  </section>
</template>
