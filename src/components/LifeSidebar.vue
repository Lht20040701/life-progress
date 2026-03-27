<script setup lang="ts">
import DayImagePanel from './DayImagePanel.vue';
import DayMarkerPanel from './DayMarkerPanel.vue';
import PeriodListPanel from './PeriodListPanel.vue';
import { useLifeProgress } from '../composables/useLifeProgress';

const { config, sidebarStats, addPeriod, handleExport, resetConfig } = useLifeProgress();
</script>

<template>
  <aside class="sidebar">
    <div class="sidebar__header">
      <p class="eyebrow">Life Blocks</p>
      <h1>{{ config.title }}</h1>
      <p class="sidebar__note">左侧维护时间段和当天图片，右侧把已经度过的每一天堆成方块墙。</p>
    </div>

    <div class="field-stack">
      <label class="field">
        <span class="field__label">标题</span>
        <input v-model.trim="config.title" maxlength="30" placeholder="例如：人生方块墙" />
      </label>

      <label class="field">
        <span class="field__label">出生日期</span>
        <input v-model="config.birthDate" type="date" />
      </label>
    </div>

    <section class="stats-grid">
      <article v-for="item in sidebarStats" :key="item.label" class="stat-card">
        <p class="stat-card__label">{{ item.label }}</p>
        <p class="stat-card__value">{{ item.value }}</p>
      </article>
    </section>

    <div class="sidebar__actions">
      <button class="ghost-button ghost-button--accent" type="button" @click="addPeriod">新增时间段</button>
      <button class="ghost-button" type="button" @click="handleExport">导出配置</button>
      <button class="ghost-button" type="button" @click="resetConfig">恢复示例</button>
    </div>

    <DayImagePanel />
    <DayMarkerPanel />
    <PeriodListPanel />
  </aside>
</template>
