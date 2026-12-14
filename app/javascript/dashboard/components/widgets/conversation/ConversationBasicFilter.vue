<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useToggle } from '@vueuse/core';
import { vOnClickOutside } from '@vueuse/components';
import { useUISettings } from 'dashboard/composables/useUISettings';
import { useEmitter } from 'dashboard/composables/emitter';
import {
  CMD_SWITCH_SORT,
  CMD_SWITCH_STATUS,
} from 'dashboard/helper/commandbar/events';
import { useMapGetter, useStore } from 'dashboard/composables/store.js';
import wootConstants from 'dashboard/constants/globals';
import SelectMenu from 'dashboard/components-next/selectmenu/SelectMenu.vue';
import NextButton from 'dashboard/components-next/button/Button.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import {
  useSellerMode,
  SELLER_MODE_STATUS_FILTERS,
  SELLER_MODE_SORT_OPTIONS,
} from 'dashboard/composables/useSellerMode';

const props = defineProps({
  isOnExpandedLayout: {
    type: Boolean,
    required: true,
  },
  showStatusFilter: {
    type: Boolean,
    default: true,
  },
  // COESA: the chat list's quick filters ({ key, icon, label, active }) live in this popover.
  quickFilters: {
    type: Array,
    default: () => [],
  },
  showAdvancedFilter: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits([
  'changeFilter',
  'toggleQuickFilter',
  'openAdvancedFilter',
  'toggleLayout',
]);

const store = useStore();
const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { isSellerMode } = useSellerMode();

const { updateUISettings } = useUISettings();

const chatStatusFilter = useMapGetter('getChatStatusFilter');
const chatSortFilter = useMapGetter('getChatSortFilter');

const [showActionsDropdown, toggleDropdown] = useToggle();

// COESA: labels left the side menu; they are picked here. Picking the active one again clears it.
const labels = useMapGetter('labels/getLabelsOnSidebar');
const activeLabel = computed(() => route.params.label || '');
const pickLabel = title => {
  toggleDropdown(false);
  const { accountId } = route.params;
  router.push(
    title === activeLabel.value
      ? { name: 'home', params: { accountId } }
      : { name: 'label_conversations', params: { accountId, label: title } }
  );
};

const currentStatusFilter = computed(() => {
  return chatStatusFilter.value || wootConstants.STATUS_TYPE.OPEN;
});

const currentSortBy = computed(() => {
  return (
    chatSortFilter.value || wootConstants.SORT_BY_TYPE.LAST_ACTIVITY_AT_DESC
  );
});

const allChatStatusOptions = computed(() => [
  {
    label: t('CHAT_LIST.CHAT_STATUS_FILTER_ITEMS.open.TEXT'),
    value: 'open',
  },
  {
    label: t('CHAT_LIST.CHAT_STATUS_FILTER_ITEMS.resolved.TEXT'),
    value: 'resolved',
  },
  {
    label: t('CHAT_LIST.CHAT_STATUS_FILTER_ITEMS.pending.TEXT'),
    value: 'pending',
  },
  {
    label: t('CHAT_LIST.CHAT_STATUS_FILTER_ITEMS.snoozed.TEXT'),
    value: 'snoozed',
  },
  {
    label: t('CHAT_LIST.CHAT_STATUS_FILTER_ITEMS.all.TEXT'),
    value: 'all',
  },
]);

const allChatSortOptions = computed(() => [
  {
    label: t('CHAT_LIST.SORT_ORDER_ITEMS.last_activity_at_asc.TEXT'),
    value: 'last_activity_at_asc',
  },
  {
    label: t('CHAT_LIST.SORT_ORDER_ITEMS.last_activity_at_desc.TEXT'),
    value: 'last_activity_at_desc',
  },
  {
    label: t('CHAT_LIST.SORT_ORDER_ITEMS.created_at_desc.TEXT'),
    value: 'created_at_desc',
  },
  {
    label: t('CHAT_LIST.SORT_ORDER_ITEMS.created_at_asc.TEXT'),
    value: 'created_at_asc',
  },
  {
    label: t('CHAT_LIST.SORT_ORDER_ITEMS.unread.TEXT'),
    value: 'unread',
  },
  {
    label: t('CHAT_LIST.SORT_ORDER_ITEMS.priority_desc.TEXT'),
    value: 'priority_desc',
  },
  {
    label: t('CHAT_LIST.SORT_ORDER_ITEMS.priority_asc.TEXT'),
    value: 'priority_asc',
  },
  {
    label: t('CHAT_LIST.SORT_ORDER_ITEMS.priority_desc_created_at_asc.TEXT'),
    value: 'priority_desc_created_at_asc',
  },
  {
    label: t('CHAT_LIST.SORT_ORDER_ITEMS.waiting_since_asc.TEXT'),
    value: 'waiting_since_asc',
  },
  {
    label: t('CHAT_LIST.SORT_ORDER_ITEMS.waiting_since_desc.TEXT'),
    value: 'waiting_since_desc',
  },
]);

const chatStatusOptions = computed(() =>
  isSellerMode.value
    ? allChatStatusOptions.value.filter(option =>
        SELLER_MODE_STATUS_FILTERS.includes(option.value)
      )
    : allChatStatusOptions.value
);

const chatSortOptions = computed(() =>
  isSellerMode.value
    ? allChatSortOptions.value.filter(option =>
        SELLER_MODE_SORT_OPTIONS.includes(option.value)
      )
    : allChatSortOptions.value
);

const activeChatStatusLabel = computed(
  () =>
    chatStatusOptions.value.find(m => m.value === chatStatusFilter.value)
      ?.label || ''
);

const activeChatSortLabel = computed(
  () =>
    chatSortOptions.value.find(m => m.value === chatSortFilter.value)?.label ||
    ''
);

const saveSelectedFilter = (type, value) => {
  updateUISettings({
    conversations_filter_by: {
      status: type === 'status' ? value : currentStatusFilter.value,
      order_by: type === 'sort' ? value : currentSortBy.value,
    },
  });
};

const handleStatusChange = value => {
  emit('changeFilter', value, 'status');
  store.dispatch('setChatStatusFilter', value);
  saveSelectedFilter('status', value);
};

const handleSortChange = value => {
  emit('changeFilter', value, 'sort');
  store.dispatch('setChatSortFilter', value);
  saveSelectedFilter('sort', value);
};

useEmitter(CMD_SWITCH_STATUS, handleStatusChange);
useEmitter(CMD_SWITCH_SORT, handleSortChange);

// COESA: the "Filters" button takes the brand colour while the list is not the default one.
const hasNonDefaultFilters = computed(() => {
  // The status control is hidden while an advanced filter or a folder narrows the list.
  if (!props.showStatusFilter) return true;
  return (
    !!activeLabel.value ||
    currentStatusFilter.value !== wootConstants.STATUS_TYPE.OPEN ||
    currentSortBy.value !== wootConstants.SORT_BY_TYPE.LAST_ACTIVITY_AT_DESC ||
    props.quickFilters.some(filter => filter.active)
  );
});

const openAdvancedFilter = () => {
  toggleDropdown(false);
  emit('openAdvancedFilter');
};

const toggleLayout = () => {
  toggleDropdown(false);
  emit('toggleLayout');
};
</script>

<template>
  <!-- COESA: one labelled "Filters" button opens everything that filters or lays out the list. -->
  <div v-on-click-outside="() => toggleDropdown(false)" class="relative flex">
    <NextButton
      :label="$t('CHAT_LIST.FILTERS_BUTTON')"
      icon="i-lucide-list-filter"
      :color="hasNonDefaultFilters ? 'blue' : 'slate'"
      faded
      sm
      :aria-expanded="showActionsDropdown"
      data-testid="chat-list-filters"
      @click="toggleDropdown()"
    />
    <div
      v-if="showActionsDropdown"
      class="mt-1 bg-n-alpha-3 backdrop-blur-[100px] border border-n-weak w-72 rounded-xl p-4 absolute z-40 top-full end-0"
    >
      <div
        v-if="showStatusFilter"
        class="flex items-center justify-between gap-2"
      >
        <span class="text-sm truncate text-n-slate-12">
          {{ $t('CHAT_LIST.CHAT_SORT.STATUS') }}
        </span>
        <SelectMenu
          :model-value="chatStatusFilter"
          :options="chatStatusOptions"
          :label="activeChatStatusLabel"
          :sub-menu-position="isOnExpandedLayout ? 'left' : 'right'"
          @update:model-value="handleStatusChange"
        />
      </div>
      <div
        class="flex items-center justify-between gap-2"
        :class="{ 'mt-4': showStatusFilter }"
      >
        <span class="text-sm truncate text-n-slate-12">
          {{ $t('CHAT_LIST.CHAT_SORT.ORDER_BY') }}
        </span>
        <SelectMenu
          :model-value="chatSortFilter"
          :options="chatSortOptions"
          :label="activeChatSortLabel"
          :sub-menu-position="isOnExpandedLayout ? 'left' : 'right'"
          @update:model-value="handleSortChange"
        />
      </div>
      <template v-if="showStatusFilter">
        <label
          v-for="filter in quickFilters"
          :key="filter.key"
          class="flex items-center justify-between gap-2 mt-4 cursor-pointer"
        >
          <span class="flex items-center min-w-0 gap-2 text-sm text-n-slate-12">
            <span
              :class="filter.icon"
              class="flex-shrink-0 size-4 text-n-slate-11"
            />
            <span class="truncate">{{ filter.label }}</span>
          </span>
          <Switch
            :model-value="filter.active"
            :aria-label="filter.label"
            :data-testid="`quick-filter-${filter.key}`"
            @change="emit('toggleQuickFilter', filter.key)"
          />
        </label>
      </template>
      <div v-if="labels.length" class="mt-4">
        <span class="text-sm text-n-slate-12">{{ $t('SIDEBAR.LABELS') }}</span>
        <div class="flex flex-wrap gap-1.5 mt-2" data-testid="chat-list-labels">
          <button
            v-for="label in labels"
            :key="label.id"
            type="button"
            class="flex items-center gap-1.5 h-6 px-2 text-xs rounded-md outline outline-1 -outline-offset-1 transition-colors duration-150 ease-out"
            :class="
              label.title === activeLabel
                ? 'outline-n-brand bg-n-brand/10 text-n-slate-12'
                : 'outline-n-weak text-n-slate-11 hover:bg-n-alpha-2'
            "
            :aria-pressed="label.title === activeLabel"
            @click="pickLabel(label.title)"
          >
            <span
              class="size-2 rounded-sm shrink-0"
              :style="{ backgroundColor: label.color }"
            />
            {{ label.title }}
          </button>
        </div>
      </div>
      <!-- The layout toggle only exists from md up, so without the advanced filter the block is empty below it. -->
      <div
        class="flex-col gap-1 pt-3 mt-4 -mx-2 border-t border-n-weak"
        :class="showAdvancedFilter ? 'flex' : 'hidden md:flex'"
      >
        <NextButton
          v-if="showAdvancedFilter"
          :label="$t('CHAT_LIST.ADVANCED_FILTER')"
          icon="i-lucide-sliders-horizontal"
          slate
          ghost
          sm
          start
          class="w-full !px-2"
          data-testid="chat-list-advanced-filter"
          @click="openAdvancedFilter"
        />
        <NextButton
          :label="
            isOnExpandedLayout
              ? $t('CHAT_LIST.COMPACT_LIST')
              : $t('CHAT_LIST.EXPAND_LIST')
          "
          :icon="
            isOnExpandedLayout ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'
          "
          slate
          ghost
          sm
          start
          class="hidden w-full !px-2 md:inline-flex"
          data-testid="chat-list-layout"
          @click="toggleLayout"
        />
      </div>
    </div>
  </div>
</template>
