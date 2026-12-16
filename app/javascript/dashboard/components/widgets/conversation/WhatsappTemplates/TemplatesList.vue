<script setup>
import { computed, onMounted, ref, toRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import { useFunctionGetter, useStore } from 'dashboard/composables/store';
import {
  COMPONENT_TYPES,
  findComponentByType,
  getTemplateKey,
} from 'dashboard/helper/templateHelper';
import { isTemplateInGroup } from 'dashboard/helper/templateGroups';
import {
  messageSnippet,
  searchable,
  templateTitle,
} from 'dashboard/helper/templateComposer';
import Button from 'dashboard/components-next/button/Button.vue';
import Icon from 'dashboard/components-next/icon/Icon.vue';

const props = defineProps({
  inboxId: {
    type: Number,
    default: undefined,
  },
  requestContactInfoOnly: {
    type: Boolean,
    default: false,
  },
  selected: {
    type: Object,
    default: null,
  },
});

const emit = defineEmits(['select']);

const { t } = useI18n();
const store = useStore();
const query = ref('');
const isRefreshing = ref(false);
const searchRef = useTemplateRef('searchRef');
const listRef = useTemplateRef('listRef');

const inboxTemplates = useFunctionGetter(
  'inboxes/getFilteredWhatsAppTemplates',
  toRef(props, 'inboxId')
);

const hasRequestContactInfoButton = template =>
  findComponentByType(template, COMPONENT_TYPES.BUTTONS)?.buttons?.some(
    button => button.type?.toUpperCase() === 'REQUEST_CONTACT_INFO'
  );

const templates = computed(() =>
  inboxTemplates.value
    .filter(
      template =>
        !props.requestContactInfoOnly || hasRequestContactInfoButton(template)
    )
    .map(template => {
      const body =
        findComponentByType(template, COMPONENT_TYPES.BODY)?.text || '';
      return {
        template,
        key: getTemplateKey(template),
        title: templateTitle(template.name),
        snippet: messageSnippet(body),
        searchText: searchable(`${template.name} ${body}`),
      };
    })
);

// Templates usually share one language; it is only worth showing when they do not.
const hasManyLanguages = computed(
  () =>
    new Set(templates.value.map(({ template }) => template.language)).size > 1
);

// Coesa: group buttons ("Cobrança", "Suporte"...) narrow the list in one click.
const templateGroups = useFunctionGetter(
  'inboxes/getTemplateGroups',
  toRef(props, 'inboxId')
);
const selectedGroupId = ref(null);
const groupFilters = computed(() => {
  const groups = templateGroups.value
    .map(group => ({
      id: group.id,
      name: group.name,
      group,
      count: templates.value.filter(({ template }) =>
        isTemplateInGroup(group, template.name)
      ).length,
    }))
    .filter(({ count }) => count);
  if (!groups.length) return [];
  return [
    {
      id: null,
      name: t('WHATSAPP_TEMPLATES.PICKER.ALL_GROUPS'),
      count: templates.value.length,
    },
    ...groups,
  ];
});
const selectedGroup = computed(
  () => groupFilters.value.find(({ id }) => id === selectedGroupId.value)?.group
);

const visibleTemplates = computed(() => {
  const words = searchable(query.value).split(/\s+/).filter(Boolean);
  return templates.value.filter(
    ({ template, searchText }) =>
      words.every(word => searchText.includes(word)) &&
      (!selectedGroup.value ||
        isTemplateInGroup(selectedGroup.value, template.name))
  );
});

const clearFilters = () => {
  query.value = '';
  selectedGroupId.value = null;
  searchRef.value?.focus();
};

// Up and down walk through the list, from the search field too.
const moveFocus = step => {
  const rows = [...(listRef.value?.querySelectorAll('button') || [])];
  const next = rows.indexOf(document.activeElement) + step;
  if (next < 0) searchRef.value?.focus();
  else rows[next]?.focus();
};

const refreshTemplates = async () => {
  isRefreshing.value = true;
  try {
    await store.dispatch('inboxes/syncTemplates', props.inboxId);
    useAlert(t('WHATSAPP_TEMPLATES.PICKER.REFRESH_SUCCESS'));
  } catch (error) {
    useAlert(t('WHATSAPP_TEMPLATES.PICKER.REFRESH_ERROR'));
  } finally {
    isRefreshing.value = false;
  }
};

onMounted(() => {
  if (!props.selected) searchRef.value?.focus({ preventScroll: true });
});
</script>

<template>
  <div
    class="flex flex-col min-h-0"
    @keydown.down.prevent="moveFocus(1)"
    @keydown.up.prevent="moveFocus(-1)"
  >
    <div class="flex flex-col gap-3 px-4 pt-4 pb-3">
      <label
        class="flex items-center gap-2 h-10 px-3 mb-0 rounded-lg bg-n-alpha-black2 outline outline-1 -outline-offset-1 outline-n-weak hover:outline-n-slate-6 focus-within:outline-n-brand"
      >
        <Icon icon="i-lucide-search" class="shrink-0 size-4 text-n-slate-11" />
        <input
          ref="searchRef"
          v-model="query"
          type="search"
          :placeholder="t('WHATSAPP_TEMPLATES.PICKER.SEARCH_PLACEHOLDER')"
          :aria-label="t('WHATSAPP_TEMPLATES.PICKER.SEARCH_PLACEHOLDER')"
          class="reset-base w-full h-full p-0 m-0 bg-transparent border-0 text-sm text-n-slate-12 placeholder:text-n-slate-11 !outline-none"
        />
      </label>
      <div
        v-if="groupFilters.length"
        class="flex flex-wrap gap-1.5"
        data-testid="template-group-filters"
      >
        <button
          v-for="filter in groupFilters"
          :key="filter.id ?? 'all'"
          type="button"
          class="inline-flex items-center gap-1.5 h-7 !px-2.5 !py-0 !text-xs font-medium !rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-brand"
          :class="
            selectedGroupId === filter.id
              ? 'bg-n-slate-12 text-n-slate-1'
              : 'bg-n-alpha-2 text-n-slate-12 hover:bg-n-alpha-3'
          "
          :aria-pressed="selectedGroupId === filter.id"
          @click="selectedGroupId = filter.id"
        >
          {{ filter.name }}
          <span class="tabular-nums opacity-70">{{ filter.count }}</span>
        </button>
      </div>
    </div>

    <ul
      v-if="visibleTemplates.length"
      ref="listRef"
      class="reset-base flex-1 min-h-0 px-2 pb-2 m-0 overflow-y-auto list-none overscroll-contain"
    >
      <li v-for="item in visibleTemplates" :key="item.key">
        <button
          type="button"
          class="flex flex-col w-full gap-0.5 !px-3 !py-2.5 !text-start !rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-n-brand"
          :class="
            item.template === selected ? 'bg-n-slate-4' : 'hover:bg-n-slate-3'
          "
          :aria-current="item.template === selected"
          data-testid="template-option"
          @click="emit('select', item.template)"
        >
          <span class="flex items-baseline w-full gap-2">
            <span
              class="flex-1 min-w-0 text-sm font-medium truncate text-n-slate-12"
            >
              {{ item.title }}
            </span>
            <span
              v-if="hasManyLanguages"
              class="text-xs shrink-0 text-n-slate-11"
            >
              {{ item.template.language }}
            </span>
          </span>
          <span
            class="text-[0.8125rem] leading-[1.125rem] line-clamp-2 text-n-slate-11"
          >
            {{ item.snippet }}
          </span>
        </button>
      </li>
    </ul>
    <div
      v-else
      class="flex flex-col items-center justify-center flex-1 gap-3 px-8 text-sm text-center text-n-slate-11"
    >
      <template v-if="templates.length">
        {{ t('WHATSAPP_TEMPLATES.PICKER.NO_MATCH') }}
        <Button
          type="button"
          sm
          slate
          faded
          :label="t('WHATSAPP_TEMPLATES.PICKER.CLEAR_FILTERS')"
          @click="clearFilters"
        />
      </template>
      <template v-else>
        {{ t('WHATSAPP_TEMPLATES.PICKER.NO_TEMPLATES_AVAILABLE') }}
      </template>
    </div>

    <div
      class="flex items-center justify-between gap-2 px-4 py-2 border-t border-n-weak"
    >
      <span class="text-xs text-n-slate-11">
        {{ t('WHATSAPP_TEMPLATES.PICKER.REFRESH_HINT') }}
      </span>
      <Button
        type="button"
        xs
        slate
        ghost
        icon="i-lucide-refresh-ccw"
        :label="t('WHATSAPP_TEMPLATES.PICKER.REFRESH_BUTTON')"
        :is-loading="isRefreshing"
        :disabled="isRefreshing"
        @click="refreshTemplates"
      />
    </div>
  </div>
</template>
