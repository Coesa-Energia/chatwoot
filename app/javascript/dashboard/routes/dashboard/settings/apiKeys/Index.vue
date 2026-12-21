<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import ApiKeysAPI from 'dashboard/api/apiKeys';
import Button from 'dashboard/components-next/button/Button.vue';
import BaseSettingsHeader from '../components/BaseSettingsHeader.vue';
import SettingsLayout from '../SettingsLayout.vue';
import ApiKeyForm from './ApiKeyForm.vue';
import { FULL_ACCESS, parseScope } from './scopes';
import {
  BaseTable,
  BaseTableRow,
  BaseTableCell,
} from 'dashboard/components-next/table';

const { t } = useI18n();

const keys = ref([]);
const permissions = ref({});
const isLoading = ref(true);
const isSaving = ref(false);
const showForm = ref(false);
// A chave recém-criada, com o segredo: só existe até fechar o aviso.
const createdKey = ref(null);
const keyToDelete = ref(null);

const tableHeaders = computed(() => [
  t('API_KEYS.TABLE.NAME'),
  t('API_KEYS.TABLE.PERMISSIONS'),
  t('API_KEYS.TABLE.OWNER'),
  t('API_KEYS.TABLE.LAST_USED'),
  t('API_KEYS.TABLE.EXPIRES'),
  '',
]);

const formatDate = value =>
  value ? new Date(value).toLocaleDateString() : null;

const scopeLabel = scope => {
  if (scope === FULL_ACCESS) return t('API_KEYS.FORM.FULL_ACCESS');
  const { area, level } = parseScope(scope);
  return `${t(`API_KEYS.AREAS.${area}.LABEL`)}: ${t(`API_KEYS.LEVELS.${level}`)}`;
};

const fetchKeys = async () => {
  try {
    const { data } = await ApiKeysAPI.get();
    keys.value = data.payload;
    permissions.value = data.permissions;
  } catch {
    useAlert(t('API_KEYS.API.FETCH_ERROR'));
  } finally {
    isLoading.value = false;
  }
};

const createKey = async attributes => {
  isSaving.value = true;
  try {
    const { data } = await ApiKeysAPI.create({ api_key: attributes });
    showForm.value = false;
    createdKey.value = data;
    await fetchKeys();
  } catch {
    useAlert(t('API_KEYS.API.SAVE_ERROR'));
  } finally {
    isSaving.value = false;
  }
};

const copyToken = async () => {
  await copyTextToClipboard(createdKey.value.token);
  useAlert(t('API_KEYS.CREATED.COPIED'));
};

const deleteKey = async () => {
  const key = keyToDelete.value;
  keyToDelete.value = null;
  try {
    await ApiKeysAPI.delete(key.id);
    await fetchKeys();
    useAlert(t('API_KEYS.API.DELETE_SUCCESS'));
  } catch {
    useAlert(t('API_KEYS.API.DELETE_ERROR'));
  }
};

onMounted(fetchKeys);
</script>

<template>
  <SettingsLayout
    :is-loading="isLoading"
    :loading-message="$t('API_KEYS.LOADING')"
  >
    <template #header>
      <BaseSettingsHeader
        :title="$t('API_KEYS.TITLE')"
        :description="$t('API_KEYS.DESCRIPTION')"
        feature-name="api_keys"
      >
        <template #actions>
          <Button
            :label="$t('API_KEYS.NEW')"
            icon="i-lucide-plus"
            size="sm"
            data-testid="api-key-new"
            @click="showForm = true"
          />
        </template>
      </BaseSettingsHeader>
    </template>

    <template #body>
      <BaseTable
        :headers="tableHeaders"
        :items="keys"
        :no-data-message="$t('API_KEYS.EMPTY')"
      >
        <template #row="{ items }">
          <BaseTableRow v-for="key in items" :key="key.id" :item="key">
            <template #default>
              <BaseTableCell>
                <div class="flex flex-col">
                  <span class="text-body-main text-n-slate-12">
                    {{ key.name }}
                  </span>
                  <span
                    class="text-xs text-n-slate-11 font-mono whitespace-nowrap"
                  >
                    {{ key.token_hint }}
                  </span>
                </div>
              </BaseTableCell>
              <BaseTableCell>
                <div class="flex flex-wrap gap-1">
                  <span
                    v-for="scope in key.scopes"
                    :key="scope"
                    class="px-1.5 py-0.5 text-xs rounded-md bg-n-alpha-2 text-n-slate-11"
                    :class="{ '!text-n-amber-11': scope === FULL_ACCESS }"
                  >
                    {{ scopeLabel(scope) }}
                  </span>
                </div>
              </BaseTableCell>
              <BaseTableCell>
                <span class="text-body-main text-n-slate-11">
                  {{ key.user?.name }}
                </span>
              </BaseTableCell>
              <BaseTableCell class="whitespace-nowrap">
                <span class="text-body-main text-n-slate-11">
                  {{
                    formatDate(key.last_used_at) || $t('API_KEYS.TABLE.NEVER')
                  }}
                </span>
              </BaseTableCell>
              <BaseTableCell class="whitespace-nowrap">
                <span
                  class="text-body-main"
                  :class="key.expired ? 'text-n-ruby-11' : 'text-n-slate-11'"
                >
                  {{
                    key.expired
                      ? $t('API_KEYS.TABLE.EXPIRED')
                      : formatDate(key.expires_at) ||
                        $t('API_KEYS.TABLE.NO_EXPIRY')
                  }}
                </span>
              </BaseTableCell>
              <BaseTableCell align="end">
                <Button
                  icon="i-woot-bin"
                  slate
                  sm
                  class="hover:enabled:text-n-ruby-11 hover:enabled:bg-n-ruby-2"
                  @click="keyToDelete = key"
                />
              </BaseTableCell>
            </template>
          </BaseTableRow>
        </template>
      </BaseTable>
    </template>

    <woot-modal v-model:show="showForm" :on-close="() => (showForm = false)">
      <ApiKeyForm
        v-if="showForm"
        :permissions="permissions"
        :is-saving="isSaving"
        @save="createKey"
        @close="showForm = false"
      />
    </woot-modal>

    <woot-modal
      :show="!!createdKey"
      :on-close="() => (createdKey = null)"
      :close-on-backdrop-click="false"
    >
      <div v-if="createdKey" class="flex flex-col h-auto overflow-auto">
        <woot-modal-header
          :header-title="$t('API_KEYS.CREATED.TITLE')"
          :header-content="$t('API_KEYS.CREATED.DESCRIPTION')"
        />
        <form
          class="flex flex-col gap-3 w-full"
          @submit.prevent="createdKey = null"
        >
          <div class="flex items-center gap-2">
            <input
              class="!mb-0 font-mono"
              type="text"
              readonly
              data-testid="api-key-token"
              :value="createdKey.token"
            />
            <Button
              type="button"
              class="shrink-0"
              icon="i-lucide-copy"
              :label="$t('API_KEYS.CREATED.COPY')"
              @click="copyToken"
            />
          </div>
          <div class="flex justify-end py-2">
            <Button
              type="submit"
              slate
              faded
              :label="$t('API_KEYS.CREATED.DONE')"
            />
          </div>
        </form>
      </div>
    </woot-modal>

    <woot-delete-modal
      :show="!!keyToDelete"
      :on-close="() => (keyToDelete = null)"
      :on-confirm="deleteKey"
      :title="$t('API_KEYS.DELETE.TITLE')"
      :message="$t('API_KEYS.DELETE.MESSAGE', { name: keyToDelete?.name })"
      :confirm-text="$t('API_KEYS.DELETE.YES')"
      :reject-text="$t('API_KEYS.DELETE.NO')"
    />
  </SettingsLayout>
</template>
