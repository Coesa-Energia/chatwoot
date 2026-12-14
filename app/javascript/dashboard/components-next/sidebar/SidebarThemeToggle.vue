<script setup>
// COESA: Claro/Escuro switch in the sidebar footer, same look as the AIOS one.
// Writes the same choice as Profile > Appearance and the command bar.
import { ref, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { LocalStorage } from 'shared/helpers/localStorage';
import { LOCAL_STORAGE_KEYS } from 'dashboard/constants/localStorage';
import { setColorTheme } from 'dashboard/helper/themeHelper.js';
import Icon from 'dashboard/components-next/icon/Icon.vue';

defineProps({
  isCollapsed: { type: Boolean, default: false },
});

const { t } = useI18n();
const isDark = ref(false);

const readTheme = () => {
  isDark.value = document.body.classList.contains('dark');
};

const applyTheme = theme => {
  LocalStorage.set(LOCAL_STORAGE_KEYS.COLOR_SCHEME, theme);
  setColorTheme(window.matchMedia('(prefers-color-scheme: dark)').matches);
  readTheme();
};

// Esmaecimento curto entre os temas (sem o círculo do AIOS). Navegador sem
// View Transitions ou pedido de menos movimento troca na hora.
const choose = theme => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduce) {
    applyTheme(theme);
    return;
  }
  document.startViewTransition(() => applyTheme(theme));
};

onMounted(readTheme);
</script>

<template>
  <button
    v-if="isCollapsed"
    type="button"
    class="flex items-center justify-center rounded-full size-8 text-n-slate-11 hover:text-n-slate-12 hover:bg-n-alpha-2 transition-colors"
    :aria-label="
      isDark
        ? t('COMMAND_BAR.COMMANDS.LIGHT_MODE')
        : t('COMMAND_BAR.COMMANDS.DARK_MODE')
    "
    @click="choose(isDark ? 'light' : 'dark')"
  >
    <Icon :icon="isDark ? 'i-lucide-sun' : 'i-lucide-moon'" class="size-4" />
  </button>
  <div
    v-else
    role="group"
    :aria-label="t('COMMAND_BAR.SECTIONS.APPEARANCE')"
    class="relative grid grid-cols-2 w-full gap-1 p-1 rounded-full bg-n-slate-3 border border-n-weak"
  >
    <!-- A pílula desliza até a opção escolhida, indicando para onde foi. -->
    <span
      aria-hidden="true"
      class="theme-pill absolute top-1 bottom-1 start-1 w-[calc(50%-0.375rem)] rounded-full bg-n-solid-1 shadow-sm"
      :class="
        isDark
          ? 'ltr:translate-x-[calc(100%+0.25rem)] rtl:-translate-x-[calc(100%+0.25rem)]'
          : ''
      "
    />
    <button
      v-for="option in [
        { key: 'light', icon: 'i-lucide-sun', label: 'LIGHT_MODE' },
        { key: 'dark', icon: 'i-lucide-moon', label: 'DARK_MODE' },
      ]"
      :key="option.key"
      type="button"
      :aria-pressed="(option.key === 'dark') === isDark"
      class="relative flex items-center justify-center gap-1.5 h-7 rounded-full text-xs font-medium transition-colors duration-200 active:scale-[0.97]"
      :class="
        (option.key === 'dark') === isDark
          ? 'text-n-slate-12'
          : 'text-n-slate-11 hover:text-n-slate-12'
      "
      @click="choose(option.key)"
    >
      <Icon :icon="option.icon" class="size-3.5" />
      {{ t(`COMMAND_BAR.COMMANDS.${option.label}`) }}
    </button>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .theme-pill {
    transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1);
  }
}
</style>
