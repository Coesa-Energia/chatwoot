<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { OnClickOutside } from '@vueuse/components';

import Button from 'dashboard/components-next/button/Button.vue';
import DropdownMenu from 'dashboard/components-next/dropdown-menu/DropdownMenu.vue';

// Coesa: the pages that manage a help center, which used to be sub-items of the side menu.
const props = defineProps({
  portal: { type: Object, required: true },
});

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const isOpen = ref(false);

const items = computed(() =>
  [
    ['portals_articles_index', 'ARTICLES', 'i-lucide-file-text'],
    ['portals_categories_index', 'CATEGORIES', 'i-lucide-shapes'],
    ['portals_locales_index', 'LOCALES', 'i-lucide-languages'],
    ['portals_settings_index', 'SETTINGS', 'i-lucide-settings'],
  ].map(([value, key, icon]) => ({
    label: t(`SIDEBAR.HELP_CENTER.${key}`),
    value,
    icon,
    action: 'open',
    isSelected: route.name === value,
  }))
);

const openPage = ({ value }) => {
  isOpen.value = false;
  router.push({
    name: value,
    params: {
      accountId: route.params.accountId,
      portalSlug: props.portal.slug,
      locale: route.params.locale || props.portal.meta?.default_locale || 'en',
    },
  });
};
</script>

<template>
  <OnClickOutside class="relative shrink-0" @trigger="isOpen = false">
    <Button
      icon="i-lucide-settings-2"
      slate
      faded
      sm
      :label="t('HELP_CENTER.MANAGE')"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    />
    <DropdownMenu
      v-if="isOpen"
      :menu-items="items"
      class="mt-2 w-48 ltr:right-0 rtl:left-0 top-full"
      @action="openPage"
    />
  </OnClickOutside>
</template>
