<script setup lang="ts">
import { useLifeProgress } from '../composables/useLifeProgress';

const {
  sortedPeriods,
  summary,
  dayCells,
  selectedDate,
  dayImageUrls,
  handleDayCellClick,
  openLightbox,
  getCellColor,
  getDayEmoji,
  getDaySpecialDescription,
  isMarkedDay,
  isFeaturedDay,
  buildCellTitle,
} = useLifeProgress();
</script>

<template>
  <section class="canvas">
    <header class="canvas__header">
      <div>
        <p class="eyebrow">Day Wall</p>
        <h2>已经走过的每一天</h2>
      </div>
      <p class="canvas__summary">
        每个小方块代表 1 天。当前一共堆叠了 {{ summary.livedDays }} 个方块
        <template v-if="summary.completedUntil">，统计到 {{ summary.completedUntil.toLocaleDateString('zh-CN') }}</template>
        。
      </p>
      <p class="canvas__tip">带图的日期会占更大的格位。单击只选中，双击看大图，悬停会继续放大预览。</p>
    </header>

    <div class="legend">
      <span class="legend__item">
        <i class="legend__swatch legend__swatch--default"></i>
        未归类
      </span>
      <span class="legend__item">
        <i class="legend__swatch legend__swatch--photo"></i>
        有图片会放大
      </span>
      <span v-for="period in sortedPeriods" :key="period.id" class="legend__item">
        <i class="legend__swatch" :style="{ '--swatch-color': period.color }"></i>
        {{ period.label }}
      </span>
    </div>

    <div class="canvas__board">
      <div v-if="dayCells.length > 0" class="day-wall">
        <button
          v-for="cell in dayCells"
          :key="cell.id"
          type="button"
          class="day-cell"
          :class="{
            'day-cell--selected': selectedDate === cell.date,
            'day-cell--image': Boolean(dayImageUrls[cell.date]),
            'day-cell--emoji': Boolean(getDayEmoji(cell.date)),
            'day-cell--featured': isFeaturedDay(cell.date),
            'day-cell--marked': isMarkedDay(cell.date),
          }"
          :style="{ '--cell-color': getCellColor(cell) }"
          :title="buildCellTitle(cell)"
          @click="handleDayCellClick(cell)"
          @dblclick="openLightbox(cell.date)"
        >
          <span
            class="day-cell__surface"
            :style="dayImageUrls[cell.date] ? { backgroundImage: `url(${dayImageUrls[cell.date]})` } : undefined"
          >
            <span v-if="getDayEmoji(cell.date)" class="day-cell__emoji">{{ getDayEmoji(cell.date) }}</span>
          </span>
          <span v-if="getDaySpecialDescription(cell.date)" class="day-cell__tooltip">
            {{ getDaySpecialDescription(cell.date) }}
          </span>
        </button>
      </div>

      <div v-else class="empty-state">出生日期设定在今天或未来时，这里暂时不会出现方块。</div>
    </div>
  </section>
</template>
