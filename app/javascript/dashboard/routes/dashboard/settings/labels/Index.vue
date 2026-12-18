<script setup>
import { useAlert } from 'dashboard/composables';
import { computed, onBeforeMount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useStoreGetters, useStore } from 'dashboard/composables/store';
import { usePolicy } from 'dashboard/composables/usePolicy';
import { LABEL_MANAGE_ALL_PERMISSION } from 'dashboard/constants/permissions';
import {
  usePageCommands,
  recordCommands,
} from 'dashboard/modules/command-bar/composables/usePageCommands';
import { picoSearch } from '@chatwoot/pico-search';

import AddLabel from './AddLabel.vue';
import {
  ALL,
  GLOBAL,
  matchesTeamFilter,
  teamFilterOptions,
} from './labelTeamFilter';
import EditLabel from './EditLabel.vue';
import BaseSettingsHeader from '../components/BaseSettingsHeader.vue';
import SettingsLayout from '../SettingsLayout.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import {
  BaseTable,
  BaseTableRow,
  BaseTableCell,
} from 'dashboard/components-next/table';

const getters = useStoreGetters();
const store = useStore();
const { t } = useI18n();
const { checkPermissions } = usePolicy();
const manageAll = computed(() =>
  checkPermissions(['administrator', LABEL_MANAGE_ALL_PERMISSION])
);

const teamName = teamId =>
  teamId
    ? getters['teams/getTeamById'].value(teamId).name
    : t('LABEL_MGMT.FORM.TEAM.GLOBAL');
// label_manage só altera as etiquetas dos próprios times; label_manage_all, todas. O servidor confere de novo.
const canManage = label =>
  manageAll.value ||
  getters['teams/getMyTeams'].value.some(team => team.id === label.team_id);

const loading = ref({});
const showAddPopup = ref(false);
const showEditPopup = ref(false);
const showDeleteConfirmationPopup = ref(false);
const selectedLabel = ref({});
const searchQuery = ref('');
const teamFilter = ref(ALL);

const records = computed(() => getters['labels/getLabels'].value);

const teamOptions = computed(() =>
  teamFilterOptions(records.value, teamName).map(option => ({
    ...option,
    label:
      option.label ??
      (option.value === GLOBAL
        ? t('LABEL_MGMT.FILTER.GLOBAL')
        : t('LABEL_MGMT.FILTER.ALL')),
  }))
);
// Só vale filtrar quando há mais de um grupo (gerais e um time, ou dois times).
const showTeamFilter = computed(() => teamOptions.value.length > 2);

const filteredRecords = computed(() => {
  const inTeam = records.value.filter(label =>
    matchesTeamFilter(label, teamFilter.value)
  );
  const query = searchQuery.value.trim();
  if (!query) return inTeam;
  return picoSearch(inTeam, query, [
    { name: 'title', weight: 4 },
    'description',
  ]);
});
const uiFlags = computed(() => getters['labels/getUIFlags'].value);

const deleteMessage = computed(() => ` ${selectedLabel.value.title}?`);

const openAddPopup = () => {
  showAddPopup.value = true;
};
const hideAddPopup = () => {
  showAddPopup.value = false;
};

const openEditPopup = response => {
  showEditPopup.value = true;
  selectedLabel.value = response;
};
const hideEditPopup = () => {
  showEditPopup.value = false;
};

const openDeletePopup = response => {
  showDeleteConfirmationPopup.value = true;
  selectedLabel.value = response;
};

const closeDeletePopup = () => {
  showDeleteConfirmationPopup.value = false;
};

const deleteLabel = async id => {
  try {
    await store.dispatch('labels/delete', id);
    useAlert(t('LABEL_MGMT.DELETE.API.SUCCESS_MESSAGE'));
  } catch (error) {
    const errorMessage =
      error?.message || t('LABEL_MGMT.DELETE.API.ERROR_MESSAGE');
    useAlert(errorMessage);
  } finally {
    loading.value[selectedLabel.value.id] = false;
  }
};

const confirmDeletion = () => {
  loading.value[selectedLabel.value.id] = true;
  closeDeletePopup();
  deleteLabel(selectedLabel.value.id);
};

const tableHeaders = computed(() => {
  return [
    t('LABEL_MGMT.LIST.TABLE_HEADER.NAME'),
    t('LABEL_MGMT.LIST.TABLE_HEADER.DESCRIPTION'),
    t('LABEL_MGMT.LIST.TABLE_HEADER.COLOR'),
    t('LABEL_MGMT.LIST.TABLE_HEADER.TEAM'),
    t('LABEL_MGMT.LIST.TABLE_HEADER.ACTION'),
  ];
});

onBeforeMount(() => {
  store.dispatch('labels/get');
  store.dispatch('teams/get');
});

usePageCommands(() => [
  { id: 'add_label', title: t('LABEL_MGMT.HEADER_BTN_TXT'), run: openAddPopup },
  ...recordCommands({
    id: 'edit_label',
    title: t('LABEL_MGMT.EDIT.TITLE'),
    icon: 'i-lucide-pencil',
    records: records.value,
    label: item => item.title,
    run: openEditPopup,
  }),
  ...recordCommands({
    id: 'delete_label',
    title: t('COMMAND_BAR.COMMANDS.DELETE_LABEL'),
    icon: 'i-lucide-trash-2',
    records: records.value,
    label: item => item.title,
    run: openDeletePopup,
  }),
]);
</script>

<template>
  <SettingsLayout
    :is-loading="uiFlags.isFetching"
    :loading-message="$t('LABEL_MGMT.LOADING')"
    :no-records-found="!records.length"
    :no-records-message="$t('LABEL_MGMT.LIST.404')"
  >
    <template #header>
      <BaseSettingsHeader
        v-model:search-query="searchQuery"
        :title="$t('LABEL_MGMT.HEADER')"
        :description="$t('LABEL_MGMT.DESCRIPTION')"
        :link-text="$t('LABEL_MGMT.LEARN_MORE')"
        :search-placeholder="$t('LABEL_MGMT.SEARCH_PLACEHOLDER')"
        feature-name="labels"
      >
        <template v-if="records?.length" #count>
          <span class="text-body-main text-n-slate-11">
            {{ $t('LABEL_MGMT.COUNT', { n: records.length }) }}
          </span>
        </template>
        <template #actions>
          <Button
            :label="$t('LABEL_MGMT.HEADER_BTN_TXT')"
            size="sm"
            @click="openAddPopup"
          />
        </template>
      </BaseSettingsHeader>
    </template>
    <template #body>
      <div
        v-if="showTeamFilter"
        role="group"
        :aria-label="$t('LABEL_MGMT.FILTER.TITLE')"
        class="flex flex-wrap items-center gap-2 mb-4"
      >
        <button
          v-for="option in teamOptions"
          :key="option.value"
          type="button"
          :aria-pressed="teamFilter === option.value"
          class="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg outline outline-1 -outline-offset-1 text-label-small transition-colors"
          :class="
            teamFilter === option.value
              ? 'bg-n-slate-12 text-n-slate-1 outline-transparent'
              : 'text-n-slate-11 outline-n-weak hover:bg-n-alpha-1 hover:text-n-slate-12'
          "
          @click="teamFilter = option.value"
        >
          {{ option.label }}
          <span class="tabular-nums opacity-70">{{ option.count }}</span>
        </button>
      </div>
      <BaseTable
        :headers="tableHeaders"
        :items="filteredRecords"
        :no-data-message="
          searchQuery || teamFilter !== ALL
            ? $t('LABEL_MGMT.NO_RESULTS')
            : $t('LABEL_MGMT.LIST.404')
        "
      >
        <template #row="{ items }">
          <BaseTableRow v-for="label in items" :key="label.title" :item="label">
            <template #default>
              <BaseTableCell class="whitespace-nowrap">
                <span class="text-body-main text-n-slate-12">
                  {{ label.title }}
                </span>
              </BaseTableCell>

              <BaseTableCell class="w-full">
                <span class="text-body-main text-n-slate-11">
                  {{ label.description }}
                </span>
              </BaseTableCell>

              <BaseTableCell>
                <div class="flex items-center">
                  <span
                    class="w-4 h-4 ltr:mr-2 rtl:ml-2 border border-solid rounded border-n-weak"
                    :style="{ backgroundColor: label.color }"
                  />
                  <span class="text-body-main text-n-slate-12">
                    {{ label.color }}
                  </span>
                </div>
              </BaseTableCell>

              <BaseTableCell class="whitespace-nowrap">
                <span class="text-body-main text-n-slate-11">
                  {{ teamName(label.team_id) }}
                </span>
              </BaseTableCell>

              <BaseTableCell align="end">
                <div
                  v-if="canManage(label)"
                  class="flex gap-3 justify-end flex-shrink-0"
                >
                  <Button
                    v-tooltip.top="$t('LABEL_MGMT.FORM.EDIT')"
                    icon="i-woot-edit-pen"
                    slate
                    sm
                    :is-loading="loading[label.id]"
                    @click="openEditPopup(label)"
                  />
                  <Button
                    v-tooltip.top="$t('LABEL_MGMT.FORM.DELETE')"
                    icon="i-woot-bin"
                    slate
                    sm
                    class="hover:enabled:text-n-ruby-11 hover:enabled:bg-n-ruby-2"
                    :is-loading="loading[label.id]"
                    @click="openDeletePopup(label)"
                  />
                </div>
              </BaseTableCell>
            </template>
          </BaseTableRow>
        </template>
      </BaseTable>
    </template>

    <woot-modal v-model:show="showAddPopup" :on-close="hideAddPopup">
      <AddLabel @close="hideAddPopup" />
    </woot-modal>

    <woot-modal v-model:show="showEditPopup" :on-close="hideEditPopup">
      <EditLabel :selected-response="selectedLabel" @close="hideEditPopup" />
    </woot-modal>

    <woot-delete-modal
      v-model:show="showDeleteConfirmationPopup"
      :on-close="closeDeletePopup"
      :on-confirm="confirmDeletion"
      :title="$t('LABEL_MGMT.DELETE.CONFIRM.TITLE')"
      :message="$t('LABEL_MGMT.DELETE.CONFIRM.MESSAGE')"
      :message-value="deleteMessage"
      :confirm-text="$t('LABEL_MGMT.DELETE.CONFIRM.YES')"
      :reject-text="$t('LABEL_MGMT.DELETE.CONFIRM.NO')"
    />
  </SettingsLayout>
</template>
