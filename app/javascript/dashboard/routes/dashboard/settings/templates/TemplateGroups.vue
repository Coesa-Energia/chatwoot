<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import { useMapGetter, useStore } from 'dashboard/composables/store';
import { INBOX_TYPES } from 'dashboard/helper/inbox';
import { isTemplateInGroup } from 'dashboard/helper/templateGroups';
import TemplateGroupsAPI from 'dashboard/api/templateGroups';
import Button from 'dashboard/components-next/button/Button.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import BaseSettingsHeader from '../components/BaseSettingsHeader.vue';
import SettingsLayout from '../SettingsLayout.vue';
import TemplateGroupForm from './TemplateGroupForm.vue';
import {
  BaseTable,
  BaseTableRow,
  BaseTableCell,
} from 'dashboard/components-next/table';

const store = useStore();
const { t } = useI18n();

const inboxes = useMapGetter('inboxes/getInboxes');
const teams = useMapGetter('teams/getTeams');

const groups = ref([]);
const enforced = ref(false);
const isLoading = ref(true);
const isSaving = ref(false);
const editingGroup = ref(null);
const showForm = ref(false);
const groupToDelete = ref(null);

const whatsappInboxes = computed(() =>
  inboxes.value.filter(inbox => inbox.channel_type === INBOX_TYPES.WHATSAPP)
);
// Um template por nome (as caixas da mesma conta do WhatsApp repetem a lista).
const allTemplates = computed(() => {
  const byName = new Map();
  whatsappInboxes.value.forEach(inbox =>
    (inbox.message_templates || []).forEach(tpl => {
      if (tpl.name && !byName.has(tpl.name))
        byName.set(tpl.name, { name: tpl.name, category: tpl.category });
    })
  );
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
});
const templateCount = group =>
  allTemplates.value.filter(tpl => isTemplateInGroup(group, tpl.name)).length;
const ungroupedCount = computed(
  () =>
    allTemplates.value.filter(
      tpl => !groups.value.some(group => isTemplateInGroup(group, tpl.name))
    ).length
);
const namesFor = (ids, records, fallback) =>
  ids.length
    ? records
        .filter(record => ids.includes(record.id))
        .map(record => record.name)
        .join(', ')
    : fallback;

const tableHeaders = computed(() => [
  t('WHATSAPP_TEMPLATE_MGMT.GROUPS.TABLE.NAME'),
  t('WHATSAPP_TEMPLATE_MGMT.GROUPS.TABLE.TEAMS'),
  t('WHATSAPP_TEMPLATE_MGMT.GROUPS.TABLE.INBOXES'),
  t('WHATSAPP_TEMPLATE_MGMT.GROUPS.TABLE.TEMPLATES'),
  '',
]);

const applyResponse = ({ data }) => {
  groups.value = data.payload;
  enforced.value = data.enforced;
};

const fetchGroups = async () => {
  isLoading.value = true;
  try {
    store.dispatch('teams/get');
    await store.dispatch('inboxes/get');
    applyResponse(await TemplateGroupsAPI.get());
  } catch {
    useAlert(t('WHATSAPP_TEMPLATE_MGMT.GROUPS.API.FETCH_ERROR'));
  } finally {
    isLoading.value = false;
  }
};

const openForm = (group = null) => {
  editingGroup.value = group;
  showForm.value = true;
};
const closeForm = () => {
  showForm.value = false;
  editingGroup.value = null;
};

const saveGroup = async attributes => {
  isSaving.value = true;
  try {
    const payload = { template_group: attributes };
    if (editingGroup.value)
      await TemplateGroupsAPI.update(editingGroup.value.id, payload);
    else await TemplateGroupsAPI.create(payload);
    applyResponse(await TemplateGroupsAPI.get());
    useAlert(t('WHATSAPP_TEMPLATE_MGMT.GROUPS.API.SAVE_SUCCESS'));
    closeForm();
  } catch {
    useAlert(t('WHATSAPP_TEMPLATE_MGMT.GROUPS.API.SAVE_ERROR'));
  } finally {
    isSaving.value = false;
  }
};

const deleteGroup = async () => {
  const group = groupToDelete.value;
  groupToDelete.value = null;
  try {
    await TemplateGroupsAPI.delete(group.id);
    applyResponse(await TemplateGroupsAPI.get());
    useAlert(t('WHATSAPP_TEMPLATE_MGMT.GROUPS.API.DELETE_SUCCESS'));
  } catch {
    useAlert(t('WHATSAPP_TEMPLATE_MGMT.GROUPS.API.DELETE_ERROR'));
  }
};

const toggleEnforcement = async value => {
  try {
    applyResponse(await TemplateGroupsAPI.setEnforcement(value));
    store.dispatch('inboxes/get');
    useAlert(t('WHATSAPP_TEMPLATE_MGMT.GROUPS.ENFORCEMENT.SUCCESS'));
  } catch {
    enforced.value = !value;
    useAlert(t('WHATSAPP_TEMPLATE_MGMT.GROUPS.API.SAVE_ERROR'));
  }
};

onMounted(fetchGroups);
</script>

<template>
  <SettingsLayout
    :is-loading="isLoading"
    :loading-message="$t('WHATSAPP_TEMPLATE_MGMT.LOADING')"
  >
    <template #header>
      <BaseSettingsHeader
        :title="$t('WHATSAPP_TEMPLATE_MGMT.GROUPS.TITLE')"
        :description="$t('WHATSAPP_TEMPLATE_MGMT.GROUPS.DESCRIPTION')"
        feature-name="whatsapp_templates"
      >
        <template #actions>
          <router-link :to="{ name: 'settings_templates' }">
            <Button
              :label="$t('WHATSAPP_TEMPLATE_MGMT.GROUPS.BACK')"
              icon="i-lucide-arrow-left"
              color="slate"
              size="sm"
            />
          </router-link>
          <Button
            :label="$t('WHATSAPP_TEMPLATE_MGMT.GROUPS.NEW')"
            icon="i-lucide-plus"
            size="sm"
            @click="openForm()"
          />
        </template>
      </BaseSettingsHeader>
    </template>

    <template #body>
      <div
        class="flex items-start gap-3 p-4 mb-4 rounded-xl outline outline-1 outline-n-weak"
      >
        <Switch
          :model-value="enforced"
          data-testid="template-groups-enforcement"
          @update:model-value="toggleEnforcement"
        />
        <div class="flex flex-col gap-1">
          <span class="text-sm font-medium text-n-slate-12">
            {{ $t('WHATSAPP_TEMPLATE_MGMT.GROUPS.ENFORCEMENT.LABEL') }}
          </span>
          <span class="text-sm text-n-slate-11">
            {{
              enforced
                ? $t('WHATSAPP_TEMPLATE_MGMT.GROUPS.ENFORCEMENT.ON')
                : $t('WHATSAPP_TEMPLATE_MGMT.GROUPS.ENFORCEMENT.OFF')
            }}
          </span>
          <span v-if="ungroupedCount" class="text-xs text-n-amber-11">
            {{
              $t('WHATSAPP_TEMPLATE_MGMT.GROUPS.ENFORCEMENT.UNGROUPED', {
                n: ungroupedCount,
              })
            }}
          </span>
        </div>
      </div>

      <BaseTable
        :headers="tableHeaders"
        :items="groups"
        :no-data-message="$t('WHATSAPP_TEMPLATE_MGMT.GROUPS.EMPTY')"
      >
        <template #row="{ items }">
          <BaseTableRow v-for="group in items" :key="group.id" :item="group">
            <template #default>
              <BaseTableCell>
                <div class="flex flex-col">
                  <span class="text-body-main text-n-slate-12">
                    {{ group.name }}
                  </span>
                  <span
                    v-if="group.description"
                    class="text-xs text-n-slate-11"
                  >
                    {{ group.description }}
                  </span>
                </div>
              </BaseTableCell>
              <BaseTableCell>
                <span class="text-body-main text-n-slate-11">
                  {{
                    namesFor(
                      group.team_ids,
                      teams,
                      $t('WHATSAPP_TEMPLATE_MGMT.GROUPS.TABLE.ALL_TEAMS')
                    )
                  }}
                </span>
              </BaseTableCell>
              <BaseTableCell>
                <span class="text-body-main text-n-slate-11">
                  {{
                    namesFor(
                      group.inbox_ids,
                      whatsappInboxes,
                      $t('WHATSAPP_TEMPLATE_MGMT.GROUPS.TABLE.ALL_INBOXES')
                    )
                  }}
                </span>
              </BaseTableCell>
              <BaseTableCell class="whitespace-nowrap">
                <span class="text-body-main text-n-slate-11">
                  {{
                    $t('WHATSAPP_TEMPLATE_MGMT.GROUPS.TABLE.COUNT', {
                      n: templateCount(group),
                    })
                  }}
                </span>
              </BaseTableCell>
              <BaseTableCell align="end">
                <div class="flex gap-3 justify-end">
                  <Button
                    icon="i-woot-edit-pen"
                    slate
                    sm
                    @click="openForm(group)"
                  />
                  <Button
                    icon="i-woot-bin"
                    slate
                    sm
                    class="hover:enabled:text-n-ruby-11 hover:enabled:bg-n-ruby-2"
                    @click="groupToDelete = group"
                  />
                </div>
              </BaseTableCell>
            </template>
          </BaseTableRow>
        </template>
      </BaseTable>
    </template>

    <woot-modal v-model:show="showForm" :on-close="closeForm">
      <TemplateGroupForm
        v-if="showForm"
        :group="editingGroup"
        :teams="teams"
        :inboxes="whatsappInboxes"
        :templates="allTemplates"
        :is-saving="isSaving"
        @save="saveGroup"
        @close="closeForm"
      />
    </woot-modal>

    <woot-delete-modal
      :show="!!groupToDelete"
      :on-close="() => (groupToDelete = null)"
      :on-confirm="deleteGroup"
      :title="$t('WHATSAPP_TEMPLATE_MGMT.GROUPS.TABLE.NAME')"
      :message="
        $t('WHATSAPP_TEMPLATE_MGMT.GROUPS.DELETE_CONFIRM', {
          name: groupToDelete?.name,
        })
      "
      :confirm-text="$t('LABEL_MGMT.DELETE.CONFIRM.YES')"
      :reject-text="$t('LABEL_MGMT.DELETE.CONFIRM.NO')"
    />
  </SettingsLayout>
</template>
