import {
  computed,
  inject,
  onBeforeUnmount,
  onMounted,
  provide,
  reactive,
  ref,
  watch,
  type InjectionKey,
} from 'vue';
import type { DayCell, DayDecoration, LifeConfig, PeriodCardEntry, PeriodState, SidebarStat } from '../types/life';
import { deleteDayImage, listDayImages, normalizeDayImage, saveDayImage, updateDayImageDescription } from '../utils/dayImages';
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
} from '../utils/life';

const DAY_DECORATIONS_STORAGE_KEY = 'life-progress::day-decorations';
const DEFAULT_DECORATION_COLOR = '#e4e8df';

const stateLabelMap: Record<PeriodState, string> = {
  past: '已完成',
  current: '当前阶段',
  future: '未来阶段',
};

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

export function createLifeProgress() {
  const config = reactive<LifeConfig>(createDefaultConfig());
  const selectedDate = ref<string | null>(null);
  const selectedImageMessage = ref('');
  const selectedDecorationMessage = ref('');
  const imageBusy = ref(false);
  const dayImageUrls = ref<Record<string, string>>({});
  const dayImageDescriptions = ref<Record<string, string>>({});
  const dayDecorations = ref<Record<string, DayDecoration>>({});
  const lightboxDate = ref<string | null>(null);
  const descriptionDraft = ref('');
  const specialDescriptionDraft = ref('');
  const specialColorDraft = ref(DEFAULT_DECORATION_COLOR);
  const specialColorEnabled = ref(false);
  const specialEmojiDraft = ref('');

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
      specialColorDraft.value = decoration?.colorOverride ?? cell?.color ?? DEFAULT_DECORATION_COLOR;
    },
    { immediate: true },
  );

  const periodCards = computed<PeriodCardEntry[]>(() =>
    sortedPeriods.value.map((period) => ({
      period,
      state: getPeriodState(period, summary.value.today),
      coveredDays: countCoveredDays(period, summary.value.birthDate, summary.value.today),
    })),
  );

  const sidebarStats = computed<SidebarStat[]>(() => [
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

  async function handleImageFile(file: File) {
    if (!selectedDate.value) {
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
    specialColorDraft.value = selectedDayCell.value?.color ?? DEFAULT_DECORATION_COLOR;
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

  return {
    config,
    selectedDate,
    selectedImageMessage,
    selectedDecorationMessage,
    imageBusy,
    dayImageUrls,
    dayImageDescriptions,
    lightboxDate,
    descriptionDraft,
    specialDescriptionDraft,
    specialColorDraft,
    specialColorEnabled,
    specialEmojiDraft,
    sortedPeriods,
    summary,
    dayCells,
    selectedDayCell,
    selectedImageUrl,
    imageDatesCount,
    lightboxImageUrl,
    lightboxDescription,
    lightboxSpecialDescription,
    periodCards,
    sidebarStats,
    stateLabelMap,
    addPeriod,
    removePeriod,
    resetConfig,
    handleExport,
    selectDay,
    openLightbox,
    closeLightbox,
    handleDayCellClick,
    handleImageFile,
    removeSelectedImage,
    saveSelectedDescription,
    saveSelectedDecoration,
    clearSelectedDecoration,
    getCellColor,
    getDayEmoji,
    getDaySpecialDescription,
    isMarkedDay,
    isFeaturedDay,
    buildCellTitle,
  };
}

export type LifeProgressContext = ReturnType<typeof createLifeProgress>;

const lifeProgressKey: InjectionKey<LifeProgressContext> = Symbol('life-progress');

export function provideLifeProgress() {
  const context = createLifeProgress();
  provide(lifeProgressKey, context);
  return context;
}

export function useLifeProgress() {
  const context = inject(lifeProgressKey);

  if (!context) {
    throw new Error('Life progress context is not available.');
  }

  return context;
}
