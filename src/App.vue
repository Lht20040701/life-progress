<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import type { DayCell, LifeConfig, PeriodState } from './types/life';
import { deleteDayImage, listDayImages, normalizeDayImage, saveDayImage, updateDayImageDescription } from './utils/dayImages';
import {
  STORAGE_KEY,
  buildDayCells,
  buildLifeSummary,
  countCoveredDays,
  createDefaultConfig,
  createPeriod,
  exportConfig,
  getPeriodState,
  sanitizeConfig,
  sortPeriods,
} from './utils/life';

interface DayDecoration {
  specialDescription?: string;
  colorOverride?: string;
  emoji?: string;
}

const DAY_DECORATIONS_STORAGE_KEY = 'life-progress::day-decorations';

const config = reactive<LifeConfig>(createDefaultConfig());
const selectedDate = ref<string | null>(null);
const selectedImageMessage = ref('');
const selectedDecorationMessage = ref('');
const imageBusy = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const dayImageUrls = ref<Record<string, string>>({});
const dayImageDescriptions = ref<Record<string, string>>({});
const dayDecorations = ref<Record<string, DayDecoration>>({});
const lightboxDate = ref<string | null>(null);
const descriptionDraft = ref('');
const specialDescriptionDraft = ref('');
const specialColorDraft = ref('#e4e8df');
const specialColorEnabled = ref(false);
const specialEmojiDraft = ref('');

function sanitizeDayDecorations(candidate: unknown) {
  if (!candidate || typeof candidate !== 'object') {
    return {};
  }

  const result: Record<string, DayDecoration> = {};

  for (const [date, rawDecoration] of Object.entries(candidate as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !rawDecoration || typeof rawDecoration !== 'object') {
      continue;
    }

    const source = rawDecoration as Record<string, unknown>;
    const specialDescription =
      typeof source.specialDescription === 'string' ? source.specialDescription.trim().slice(0, 140) : '';
    const colorOverride = typeof source.colorOverride === 'string' ? source.colorOverride.trim() : '';
    const emoji = typeof source.emoji === 'string' ? source.emoji.trim().slice(0, 8) : '';

    if (!specialDescription && !colorOverride && !emoji) {
      continue;
    }

    result[date] = {
      ...(specialDescription ? { specialDescription } : {}),
      ...(colorOverride ? { colorOverride } : {}),
      ...(emoji ? { emoji } : {}),
    };
  }

  return result;
}

function applyConfig(nextConfig: LifeConfig) {
  config.title = nextConfig.title;
  config.birthDate = nextConfig.birthDate;
  config.periods = nextConfig.periods;
}

function revokeAllImageUrls() {
  for (const url of Object.values(dayImageUrls.value)) {
    URL.revokeObjectURL(url);
  }
}

function replaceImageUrls(nextUrls: Record<string, string>) {
  revokeAllImageUrls();
  dayImageUrls.value = nextUrls;
}

function replaceImageDescriptions(nextDescriptions: Record<string, string>) {
  dayImageDescriptions.value = nextDescriptions;
}

function setImageUrl(date: string, nextUrl: string | null) {
  const previousUrl = dayImageUrls.value[date];

  if (previousUrl) {
    URL.revokeObjectURL(previousUrl);
  }

  const nextMap = { ...dayImageUrls.value };

  if (nextUrl) {
    nextMap[date] = nextUrl;
  } else {
    delete nextMap[date];
  }

  dayImageUrls.value = nextMap;
}

function setImageDescription(date: string, description: string | null) {
  const nextMap = { ...dayImageDescriptions.value };
  const trimmed = description?.trim() ?? '';

  if (trimmed) {
    nextMap[date] = trimmed;
  } else {
    delete nextMap[date];
  }

  dayImageDescriptions.value = nextMap;
}

async function loadStoredImages() {
  try {
    const storedImages = await listDayImages();
    const nextUrls: Record<string, string> = {};
    const nextDescriptions: Record<string, string> = {};

    for (const item of storedImages) {
      nextUrls[item.date] = URL.createObjectURL(item.blob);

      if (item.description?.trim()) {
        nextDescriptions[item.date] = item.description.trim();
      }
    }

    replaceImageUrls(nextUrls);
    replaceImageDescriptions(nextDescriptions);
  } catch (error) {
    selectedImageMessage.value = error instanceof Error ? error.message : '本地图片加载失败。';
  }
}

function handleGlobalKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    lightboxDate.value = null;
  }
}

onMounted(async () => {
  window.addEventListener('keydown', handleGlobalKeydown);
  const raw = window.localStorage.getItem(STORAGE_KEY);
  const rawDecorations = window.localStorage.getItem(DAY_DECORATIONS_STORAGE_KEY);

  if (raw) {
    try {
      applyConfig(sanitizeConfig(JSON.parse(raw)));
    } catch {
      applyConfig(createDefaultConfig());
    }
  }

  if (rawDecorations) {
    try {
      dayDecorations.value = sanitizeDayDecorations(JSON.parse(rawDecorations));
    } catch {
      dayDecorations.value = {};
    }
  }

  await loadStoredImages();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalKeydown);
  revokeAllImageUrls();
});

watch(
  config,
  (value) => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  },
  { deep: true },
);

watch(
  dayDecorations,
  (value) => {
    window.localStorage.setItem(DAY_DECORATIONS_STORAGE_KEY, JSON.stringify(value));
  },
  { deep: true },
);

const sortedPeriods = computed(() => sortPeriods(config.periods));
const summary = computed(() => buildLifeSummary(config, sortedPeriods.value));
const dayCells = computed(() => buildDayCells(config, sortedPeriods.value));
const selectedDayCell = computed(() => dayCells.value.find((cell) => cell.date === selectedDate.value) ?? null);
const selectedDayDecoration = computed(() => (selectedDate.value ? dayDecorations.value[selectedDate.value] ?? null : null));
const selectedImageUrl = computed(() => (selectedDate.value ? dayImageUrls.value[selectedDate.value] ?? null : null));
const selectedImageDescription = computed(() =>
  selectedDate.value ? dayImageDescriptions.value[selectedDate.value] ?? '' : '',
);
const imageDatesCount = computed(() => Object.keys(dayImageUrls.value).length);
const lightboxImageUrl = computed(() => (lightboxDate.value ? dayImageUrls.value[lightboxDate.value] ?? null : null));
const lightboxDescription = computed(() => (lightboxDate.value ? dayImageDescriptions.value[lightboxDate.value] ?? '' : ''));
const lightboxSpecialDescription = computed(() =>
  lightboxDate.value ? dayDecorations.value[lightboxDate.value]?.specialDescription ?? '' : '',
);

watch(
  dayCells,
  (cells) => {
    if (cells.length === 0) {
      selectedDate.value = null;
      return;
    }

    const exists = selectedDate.value ? cells.some((cell) => cell.date === selectedDate.value) : false;

    if (!exists) {
      selectedDate.value = cells[cells.length - 1].date;
    }
  },
  { immediate: true },
);

watch(
  [selectedDate, dayImageDescriptions],
  () => {
    descriptionDraft.value = selectedDate.value ? dayImageDescriptions.value[selectedDate.value] ?? '' : '';
  },
  { immediate: true },
);

watch(
  [selectedDate, dayDecorations, dayCells],
  () => {
    const cell = selectedDayCell.value;
    const decoration = selectedDayDecoration.value;
    specialDescriptionDraft.value = decoration?.specialDescription ?? '';
    specialEmojiDraft.value = decoration?.emoji ?? '';
    specialColorEnabled.value = Boolean(decoration?.colorOverride);
    specialColorDraft.value = decoration?.colorOverride ?? cell?.color ?? '#e4e8df';
  },
  { immediate: true },
);

const periodCards = computed(() =>
  sortedPeriods.value.map((period) => ({
    period,
    state: getPeriodState(period, summary.value.today),
    coveredDays: countCoveredDays(period, summary.value.birthDate, summary.value.today),
  })),
);

const sidebarStats = computed(() => [
  {
    label: '已走过',
    value: `${summary.value.livedDays} 天`,
  },
  {
    label: '当前年龄',
    value: `${summary.value.ageYears} 岁 ${summary.value.ageMonths} 个月`,
  },
  {
    label: '当前阶段',
    value: summary.value.currentPeriod?.label ?? '未归类',
  },
  {
    label: '带图日期',
    value: `${imageDatesCount.value} 天`,
  },
]);

const stateLabelMap: Record<PeriodState, string> = {
  past: '已完成',
  current: '当前阶段',
  future: '未来阶段',
};

function addPeriod() {
  config.periods = [...config.periods, createPeriod(config.periods.length)];
}

function removePeriod(id: string) {
  config.periods = config.periods.filter((period) => period.id !== id);
}

function resetConfig() {
  applyConfig(createDefaultConfig());
  selectedImageMessage.value = '';
}

function handleExport() {
  exportConfig(sanitizeConfig(JSON.parse(JSON.stringify(config))));
}

function selectDay(date: string) {
  selectedDate.value = date;
  selectedImageMessage.value = '';
  selectedDecorationMessage.value = '';
}

function openLightbox(date: string) {
  if (!dayImageUrls.value[date]) {
    return;
  }

  selectedDate.value = date;
  lightboxDate.value = date;
}

function closeLightbox() {
  lightboxDate.value = null;
}

function handleDayCellClick(cell: DayCell) {
  selectDay(cell.date);
}

function openImagePicker() {
  if (!selectedDate.value || imageBusy.value) {
    return;
  }

  fileInput.value?.click();
}

async function handleImageChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];

  if (!file || !selectedDate.value) {
    target.value = '';
    return;
  }

  imageBusy.value = true;
  selectedImageMessage.value = '';

  try {
    const normalizedImage = await normalizeDayImage(file);
    await saveDayImage(selectedDate.value, normalizedImage);
    setImageUrl(selectedDate.value, URL.createObjectURL(normalizedImage));
    descriptionDraft.value = dayImageDescriptions.value[selectedDate.value] ?? '';
    selectedImageMessage.value = '这一天的图片已更新。';
  } catch (error) {
    selectedImageMessage.value = error instanceof Error ? error.message : '图片保存失败。';
  } finally {
    imageBusy.value = false;
    target.value = '';
  }
}

async function removeSelectedImage() {
  if (!selectedDate.value || !selectedImageUrl.value) {
    return;
  }

  imageBusy.value = true;
  selectedImageMessage.value = '';

  try {
    await deleteDayImage(selectedDate.value);
    setImageUrl(selectedDate.value, null);
    setImageDescription(selectedDate.value, null);
    descriptionDraft.value = '';
    selectedImageMessage.value = '这一天的图片已删除。';
  } catch (error) {
    selectedImageMessage.value = error instanceof Error ? error.message : '图片删除失败。';
  } finally {
    imageBusy.value = false;
  }
}

async function saveSelectedDescription() {
  if (!selectedDate.value || !selectedImageUrl.value) {
    return;
  }

  imageBusy.value = true;
  selectedImageMessage.value = '';

  try {
    const normalizedDescription = descriptionDraft.value.trim().slice(0, 140);
    await updateDayImageDescription(selectedDate.value, normalizedDescription);
    setImageDescription(selectedDate.value, normalizedDescription);
    descriptionDraft.value = normalizedDescription;
    selectedImageMessage.value = normalizedDescription ? '图片描述已保存。' : '图片描述已清空。';
  } catch (error) {
    selectedImageMessage.value = error instanceof Error ? error.message : '描述保存失败。';
  } finally {
    imageBusy.value = false;
  }
}

function setDayDecoration(date: string, decoration: DayDecoration | null) {
  const nextMap = { ...dayDecorations.value };

  if (!decoration || (!decoration.specialDescription && !decoration.colorOverride && !decoration.emoji)) {
    delete nextMap[date];
  } else {
    nextMap[date] = decoration;
  }

  dayDecorations.value = nextMap;
}

function saveSelectedDecoration() {
  if (!selectedDate.value) {
    return;
  }

  const nextDecoration: DayDecoration = {
    specialDescription: specialDescriptionDraft.value.trim().slice(0, 140),
    colorOverride: specialColorEnabled.value ? specialColorDraft.value : '',
    emoji: specialEmojiDraft.value.trim().slice(0, 8),
  };

  setDayDecoration(selectedDate.value, nextDecoration);
  selectedDecorationMessage.value =
    nextDecoration.specialDescription || nextDecoration.colorOverride || nextDecoration.emoji
      ? '当天标记已保存。'
      : '当天标记已清空。';
}

function clearSelectedDecoration() {
  if (!selectedDate.value) {
    return;
  }

  setDayDecoration(selectedDate.value, null);
  specialDescriptionDraft.value = '';
  specialEmojiDraft.value = '';
  specialColorEnabled.value = false;
  specialColorDraft.value = selectedDayCell.value?.color ?? '#e4e8df';
  selectedDecorationMessage.value = '当天标记已清空。';
}

function getDayDecoration(date: string) {
  return dayDecorations.value[date] ?? null;
}

function getCellColor(cell: DayCell) {
  return getDayDecoration(cell.date)?.colorOverride ?? cell.color;
}

function getDayEmoji(date: string) {
  return getDayDecoration(date)?.emoji ?? '';
}

function getDaySpecialDescription(date: string) {
  return getDayDecoration(date)?.specialDescription?.trim() ?? '';
}

function isMarkedDay(date: string) {
  return Boolean(getDayDecoration(date));
}

function isFeaturedDay(date: string) {
  return Boolean(dayImageUrls.value[date] || getDayEmoji(date));
}

function buildCellTitle(cell: DayCell) {
  const description = dayImageDescriptions.value[cell.date]?.trim();
  const specialDescription = getDaySpecialDescription(cell.date);
  const emoji = getDayEmoji(cell.date);
  const suffix = dayImageUrls.value[cell.date] ? '已有图片，单击选中，双击看大图' : '点击选择并上传图片';
  return `${cell.tooltip}${description ? ` · 图片描述：${description}` : ''}${specialDescription ? ` · 当天备注：${specialDescription}` : ''}${emoji ? ` · Emoji：${emoji}` : ''} · ${suffix}`;
}
</script>

<template>
  <div class="app-shell">
    <div class="ambient ambient--left"></div>
    <div class="ambient ambient--right"></div>

    <section class="workspace panel">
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
                <button
                  class="ghost-button"
                  type="button"
                  :disabled="!selectedImageUrl || imageBusy"
                  @click="saveSelectedDescription"
                >
                  保存描述
                </button>
              </div>
            </template>

            <template v-else>
              <div class="photo-preview photo-preview--empty">先点右侧任意一天，再给这一天绑定一张图片。</div>
            </template>

            <input ref="fileInput" class="visually-hidden" type="file" accept="image/*" @change="handleImageChange" />
            <p v-if="selectedImageMessage" class="photo-card__feedback">{{ selectedImageMessage }}</p>
          </div>
        </section>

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
                <button class="ghost-button" type="button" @click="clearSelectedDecoration">
                  清空当天标记
                </button>
              </div>

              <p v-if="selectedDecorationMessage" class="photo-card__feedback">{{ selectedDecorationMessage }}</p>
            </template>

            <template v-else>
              <div class="photo-preview photo-preview--empty">先点右侧任意一天，再给这一天添加特殊标记。</div>
            </template>
          </div>
        </section>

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
      </aside>

      <div class="divider" aria-hidden="true"></div>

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

          <div v-else class="empty-state">
            出生日期设定在今天或未来时，这里暂时不会出现方块。
          </div>
        </div>
      </section>
    </section>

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
  </div>
</template>

<style scoped>
.app-shell {
  position: relative;
  width: 100%;
  min-height: 100vh;
  margin: 0;
  padding: 0;
}

.ambient {
  position: absolute;
  border-radius: 999px;
  filter: blur(34px);
  opacity: 0.24;
  pointer-events: none;
}

.ambient--left {
  width: 260px;
  height: 260px;
  top: 8px;
  left: -60px;
  background: radial-gradient(circle, rgba(241, 195, 178, 0.52), transparent 70%);
}

.ambient--right {
  width: 300px;
  height: 300px;
  top: 64px;
  right: -90px;
  background: radial-gradient(circle, rgba(185, 217, 215, 0.46), transparent 70%);
}

.panel {
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(69, 83, 83, 0.08);
  border-radius: 0;
  box-shadow: 0 20px 56px rgba(69, 83, 83, 0.08);
  backdrop-filter: blur(16px);
}

.workspace {
  display: grid;
  grid-template-columns: minmax(440px, 540px) 1px minmax(0, 1fr);
  width: 100%;
  min-height: 100vh;
  overflow: hidden;
}

.sidebar,
.canvas {
  min-height: 0;
  padding: 32px;
}

.sidebar {
  display: grid;
  align-content: start;
  gap: 22px;
  overflow: auto;
  background: linear-gradient(180deg, rgba(255, 252, 248, 0.92), rgba(250, 247, 240, 0.88));
}

.canvas {
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
  gap: 18px;
  overflow: hidden;
}

.divider {
  background: linear-gradient(180deg, rgba(69, 83, 83, 0), rgba(69, 83, 83, 0.12), rgba(69, 83, 83, 0));
}

.eyebrow,
.field__label,
.stat-card__label {
  margin: 0;
  font-size: 0.76rem;
  text-transform: uppercase;
  letter-spacing: 0.18em;
  color: #918475;
}

.sidebar__header h1,
.section-head h2,
.canvas__header h2 {
  margin: 0;
  letter-spacing: -0.03em;
  color: #213234;
}

.sidebar__header h1 {
  margin-top: 10px;
  font-size: clamp(2rem, 4vw, 3rem);
  line-height: 0.94;
}

.sidebar__note,
.section-head__note,
.canvas__summary,
.canvas__tip,
.empty-state,
.photo-card__feedback,
.photo-card__caption {
  margin: 0;
  color: #6b797a;
  line-height: 1.7;
}

.field-stack,
.period-list {
  display: grid;
  gap: 14px;
}

.field {
  display: grid;
  gap: 9px;
}

.field input {
  width: 100%;
  padding: 14px 16px;
  border: 1px solid rgba(87, 101, 102, 0.12);
  border-radius: 16px;
  background: rgba(255, 253, 249, 0.98);
  color: #223234;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

.field input:focus,
.period-card__title:focus {
  outline: none;
  border-color: rgba(136, 185, 183, 0.62);
  box-shadow: 0 0 0 4px rgba(185, 217, 215, 0.28);
  transform: translateY(-1px);
}

.field textarea {
  width: 100%;
  min-height: 92px;
  padding: 14px 16px;
  border: 1px solid rgba(87, 101, 102, 0.12);
  border-radius: 16px;
  background: rgba(255, 253, 249, 0.98);
  color: #223234;
  resize: vertical;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease, opacity 0.2s ease;
}

.field textarea:focus {
  outline: none;
  border-color: rgba(136, 185, 183, 0.62);
  box-shadow: 0 0 0 4px rgba(185, 217, 215, 0.28);
  transform: translateY(-1px);
}

.field--textarea {
  margin-top: 16px;
}

.field--disabled textarea {
  opacity: 0.58;
}

.marker-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 132px;
  gap: 12px;
  margin-top: 16px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.stat-card {
  padding: 15px;
  border-radius: 20px;
  background: rgba(251, 248, 242, 0.95);
  border: 1px solid rgba(87, 101, 102, 0.06);
}

.stat-card__label,
.stat-card__value {
  margin: 0;
}

.stat-card__value {
  margin-top: 8px;
  font-size: 1.12rem;
  line-height: 1.35;
  color: #243335;
  font-weight: 700;
}

.sidebar__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.sidebar__actions--compact {
  margin-top: 16px;
}

.ghost-button,
.text-button,
.day-cell {
  border: none;
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.ghost-button:hover,
.text-button:hover {
  transform: translateY(-1px);
}

.ghost-button {
  padding: 11px 15px;
  border-radius: 999px;
  background: #f7f1e8;
  color: #43595a;
  box-shadow: inset 0 0 0 1px rgba(87, 101, 102, 0.08);
}

.ghost-button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
}

.ghost-button--accent {
  background: #b8d9d7;
  color: #223738;
}

.section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.photo-panel,
.periods {
  display: grid;
  gap: 14px;
}

.photo-card,
.period-card {
  padding: 16px;
  border-radius: 24px;
  border: 1px solid rgba(87, 101, 102, 0.08);
  background: rgba(255, 253, 248, 0.94);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.36);
}

.photo-card__meta,
.period-card__top,
.period-card__fields,
.period-card__meta {
  display: grid;
  gap: 12px;
}

.photo-card__meta,
.period-card__top {
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
}

.photo-card__date {
  margin: 0;
  font-size: 1.04rem;
  font-weight: 700;
  color: #223234;
}

.photo-chip {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  padding: 9px 12px;
  border-radius: 999px;
  background: rgba(228, 232, 223, 0.95);
  color: #5f7071;
  font-size: 0.88rem;
}

.photo-chip--filled {
  background: rgba(185, 217, 215, 0.55);
  color: #2a4344;
}

.photo-preview {
  display: grid;
  place-items: center;
  min-height: 180px;
  margin-top: 14px;
  border-radius: 20px;
  overflow: hidden;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.75), rgba(244, 240, 231, 0.92));
  border: 1px solid rgba(87, 101, 102, 0.08);
}

.photo-preview--button {
  position: relative;
  width: 100%;
  padding: 0;
  cursor: zoom-in;
  overflow: hidden;
}

.photo-preview img {
  width: 100%;
  height: 220px;
  object-fit: cover;
}

.photo-preview__hint {
  position: absolute;
  right: 12px;
  bottom: 12px;
  padding: 7px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.82);
  color: #42595b;
  font-size: 0.82rem;
  box-shadow: 0 10px 20px rgba(87, 101, 102, 0.1);
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
  color: #596a6c;
  font-size: 0.94rem;
}

.toggle input {
  width: 16px;
  height: 16px;
}

.photo-preview--empty {
  padding: 22px;
  text-align: center;
  color: #718082;
}

.photo-card__feedback {
  margin-top: 12px;
}

.period-card--current {
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.36),
    0 0 0 4px color-mix(in srgb, var(--period-color) 16%, transparent);
}

.period-card__fields {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 14px;
}

.period-card__title {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid rgba(87, 101, 102, 0.12);
  border-radius: 14px;
  background: #fffefb;
  color: #223234;
}

.field--compact {
  gap: 7px;
}

.field--color {
  align-content: start;
}

.color-picker {
  width: 100%;
  min-height: 48px;
  padding: 6px;
  border: 1px solid rgba(87, 101, 102, 0.12);
  border-radius: 14px;
  background: #fffefb;
}

.text-button {
  padding: 10px 12px;
  border-radius: 999px;
  background: rgba(241, 195, 178, 0.34);
  color: #9b726a;
}

.period-card__meta {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: 14px;
  font-size: 0.9rem;
  color: #617173;
}

.canvas__header {
  display: grid;
  gap: 8px;
}

.canvas__header h2 {
  font-size: clamp(1.9rem, 3vw, 2.8rem);
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  padding-bottom: 2px;
}

.legend__item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.92rem;
  color: #586a6c;
}

.legend__swatch {
  width: 12px;
  height: 12px;
  border-radius: 4px;
  background: var(--swatch-color);
}

.legend__swatch--default {
  --swatch-color: #e4e8df;
}

.legend__swatch--photo {
  --swatch-color: #d7e8ec;
  box-shadow: 0 0 0 2px rgba(185, 217, 215, 0.52);
}

.canvas__board {
  min-height: 0;
  height: 100%;
  padding: 28px;
  border-radius: 28px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.76), rgba(248, 244, 236, 0.95)),
    repeating-linear-gradient(
      90deg,
      rgba(87, 101, 102, 0.02) 0 1px,
      transparent 1px 86px
    );
  border: 1px solid rgba(87, 101, 102, 0.08);
  overflow: auto;
}

.day-wall {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(18px, 18px));
  grid-auto-rows: 18px;
  gap: 8px;
  align-content: start;
  padding: 16px;
}

.day-cell {
  position: relative;
  display: block;
  width: 18px;
  height: 18px;
  padding: 0;
  background: transparent;
  border-radius: 5px;
  cursor: pointer;
  overflow: visible;
  appearance: none;
}

.day-cell__surface {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  background: var(--cell-color);
  background-position: center;
  background-size: cover;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
  transform-origin: center;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-radius 0.18s ease;
}

.day-cell__tooltip {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 12px);
  z-index: 18;
  width: max-content;
  max-width: min(240px, 28vw);
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(255, 253, 249, 0.96);
  border: 1px solid rgba(87, 101, 102, 0.1);
  box-shadow: 0 18px 36px rgba(87, 101, 102, 0.18);
  color: #435557;
  font-size: 0.84rem;
  line-height: 1.55;
  text-align: left;
  white-space: normal;
  pointer-events: none;
  opacity: 0;
  transform: translate(-50%, 8px) scale(0.96);
  transform-origin: bottom center;
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.day-cell__tooltip::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 100%;
  width: 12px;
  height: 12px;
  background: rgba(255, 253, 249, 0.96);
  border-right: 1px solid rgba(87, 101, 102, 0.1);
  border-bottom: 1px solid rgba(87, 101, 102, 0.1);
  transform: translate(-50%, -6px) rotate(45deg);
}

.day-cell:hover .day-cell__surface {
  transform: scale(1.18);
  box-shadow: 0 8px 14px rgba(87, 101, 102, 0.14);
}

.day-cell:hover .day-cell__tooltip,
.day-cell:focus-visible .day-cell__tooltip {
  opacity: 1;
  transform: translate(-50%, 0) scale(1);
}

.day-cell--selected {
  z-index: 6;
}

.day-cell--selected .day-cell__surface {
  box-shadow:
    0 0 0 2px rgba(184, 217, 215, 0.88),
    0 6px 14px rgba(87, 101, 102, 0.12);
}

.day-cell--image {
  z-index: 3;
}

.day-cell--featured {
  z-index: 3;
  width: auto;
  height: auto;
  grid-column: span 2;
  grid-row: span 2;
}

.day-cell--image .day-cell__surface,
.day-cell--emoji .day-cell__surface {
  width: 100%;
  height: 100%;
  transform: scale(1);
  border-radius: 8px;
  box-shadow:
    0 14px 24px rgba(87, 101, 102, 0.16),
    0 0 0 1px rgba(255, 255, 255, 0.92);
}

.day-cell--marked .day-cell__surface {
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.22),
    0 0 0 1px rgba(184, 217, 215, 0.4);
}

.day-cell--marked:hover,
.day-cell--marked:focus-visible {
  z-index: 14;
}

.day-cell__emoji {
  position: relative;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  font-size: 1.4rem;
  line-height: 1;
  text-shadow: 0 4px 10px rgba(255, 255, 255, 0.28);
}

.day-cell--image:hover,
.day-cell--image.day-cell--selected {
  z-index: 12;
}

.day-cell--featured:hover,
.day-cell--featured.day-cell--selected {
  z-index: 12;
}

.day-cell--featured:hover .day-cell__surface,
.day-cell--featured.day-cell--selected:hover .day-cell__surface {
  transform: scale(2.55);
  border-radius: 14px;
  box-shadow:
    0 28px 56px rgba(87, 101, 102, 0.28),
    0 0 0 1px rgba(255, 255, 255, 0.94);
}

.lightbox {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 28px;
  background: rgba(32, 43, 44, 0.6);
  backdrop-filter: blur(10px);
}

.lightbox__close {
  position: absolute;
  top: 20px;
  right: 20px;
  padding: 10px 14px;
  border: none;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.88);
  color: #304243;
  cursor: pointer;
}

.lightbox__figure {
  margin: 0;
  display: grid;
  gap: 12px;
  justify-items: center;
}

.lightbox__figure img {
  display: block;
  max-width: min(88vw, 1280px);
  max-height: 82vh;
  border-radius: 20px;
  box-shadow: 0 28px 64px rgba(12, 18, 18, 0.34);
}

.lightbox__figure figcaption {
  display: grid;
  gap: 6px;
  justify-items: center;
  color: rgba(255, 255, 255, 0.92);
  font-size: 0.95rem;
  letter-spacing: 0.04em;
}

.lightbox__figure figcaption strong {
  font-size: 1rem;
  font-weight: 700;
}

.lightbox__figure figcaption span {
  max-width: min(72ch, 82vw);
  text-align: center;
  line-height: 1.7;
  letter-spacing: 0;
}

.empty-state {
  display: grid;
  place-items: center;
  min-height: 320px;
  text-align: center;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

@media (max-width: 1080px) {
  .workspace {
    grid-template-columns: 1fr;
  }

  .divider {
    width: auto;
    height: 1px;
    background: linear-gradient(90deg, rgba(69, 83, 83, 0), rgba(69, 83, 83, 0.12), rgba(69, 83, 83, 0));
  }

  .canvas {
    min-height: 60vh;
  }
}

@media (max-width: 720px) {
  .app-shell {
    width: 100%;
    padding: 0;
  }

  .sidebar,
  .canvas {
    padding: 20px;
  }

  .stats-grid,
  .marker-grid,
  .period-card__fields,
  .period-card__meta,
  .photo-card__meta {
    grid-template-columns: 1fr;
  }

  .section-head,
  .period-card__top {
    grid-template-columns: 1fr;
  }

  .canvas__board {
    padding: 20px;
  }

  .day-wall {
    grid-template-columns: repeat(auto-fill, minmax(14px, 14px));
    grid-auto-rows: 14px;
    gap: 5px;
    padding: 10px;
  }

  .day-cell {
    width: 14px;
    height: 14px;
  }

  .day-cell--image .day-cell__surface {
    transform: scale(1);
  }

  .day-cell--emoji .day-cell__surface {
    transform: scale(1);
  }

  .day-cell--featured:hover .day-cell__surface,
  .day-cell--featured.day-cell--selected:hover .day-cell__surface {
    transform: scale(2.35);
  }

  .day-cell__emoji {
    font-size: 1.1rem;
  }
}
</style>
