<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import { DEFAULT_LEVELS, scopesFromLevels } from './scopes';

const props = defineProps({
  // { conversations: ['read', 'write'], messages: ['send'], ... } como o servidor informa.
  permissions: { type: Object, default: () => ({}) },
  isSaving: { type: Boolean, default: false },
});

const emit = defineEmits(['save', 'close']);
const { t } = useI18n();

const EXPIRY_OPTIONS = [30, 90, 365, 0];

const name = ref('');
const expiresInDays = ref(90);
const fullAccess = ref(false);
// Toda área começa em '' (sem acesso) para o seletor ter sempre uma opção marcada.
const levels = ref(
  Object.fromEntries(
    Object.keys(props.permissions).map(area => [
      area,
      DEFAULT_LEVELS[area] || '',
    ])
  )
);

const scopes = computed(() => scopesFromLevels(levels.value, fullAccess.value));
const canSave = computed(() => name.value.trim() && scopes.value.length);

const save = () =>
  emit('save', {
    name: name.value.trim(),
    scopes: scopes.value,
    expires_in_days: expiresInDays.value,
  });
</script>

<template>
  <div class="flex flex-col h-auto overflow-auto">
    <woot-modal-header
      :header-title="t('API_KEYS.FORM.TITLE')"
      :header-content="t('API_KEYS.FORM.DESCRIPTION')"
    />
    <form class="flex flex-col gap-3 w-full" @submit.prevent="save">
      <label>
        {{ t('API_KEYS.FORM.NAME') }}
        <input
          v-model="name"
          type="text"
          maxlength="80"
          data-testid="api-key-name"
          :placeholder="t('API_KEYS.FORM.NAME_PLACEHOLDER')"
        />
      </label>

      <label>
        {{ t('API_KEYS.FORM.EXPIRY') }}
        <select v-model.number="expiresInDays" data-testid="api-key-expiry">
          <option v-for="days in EXPIRY_OPTIONS" :key="days" :value="days">
            {{
              days
                ? t('API_KEYS.FORM.EXPIRY_DAYS', { n: days })
                : t('API_KEYS.FORM.EXPIRY_NEVER')
            }}
          </option>
        </select>
      </label>

      <fieldset>
        <legend class="text-sm">{{ t('API_KEYS.FORM.PERMISSIONS') }}</legend>
        <p class="text-xs text-n-slate-11 mb-2">
          {{ t('API_KEYS.FORM.PERMISSIONS_HELP') }}
        </p>

        <label class="flex items-center gap-2 text-sm font-normal mb-2">
          <input
            v-model="fullAccess"
            type="checkbox"
            data-testid="api-key-full-access"
          />
          {{ t('API_KEYS.FORM.FULL_ACCESS') }}
        </label>
        <p v-if="fullAccess" class="text-xs text-n-amber-11 mb-2">
          {{ t('API_KEYS.FORM.FULL_ACCESS_WARNING') }}
        </p>

        <div
          v-else
          class="flex flex-col rounded-lg outline outline-1 outline-n-weak divide-y divide-n-weak"
        >
          <div
            v-for="(areaLevels, area) in permissions"
            :key="area"
            class="flex items-center justify-between gap-4 px-3 py-2"
          >
            <div class="flex flex-col min-w-0">
              <span class="text-sm text-n-slate-12">
                {{ t(`API_KEYS.AREAS.${area}.LABEL`) }}
              </span>
              <span class="text-xs text-n-slate-11">
                {{ t(`API_KEYS.AREAS.${area}.HELP`) }}
              </span>
            </div>
            <select
              v-model="levels[area]"
              class="!mb-0 !w-40 shrink-0"
              :data-testid="`api-key-area-${area}`"
            >
              <option value="">
                {{ t('API_KEYS.LEVELS.none') }}
              </option>
              <option v-for="level in areaLevels" :key="level" :value="level">
                {{ t(`API_KEYS.LEVELS.${level}`) }}
              </option>
            </select>
          </div>
        </div>
      </fieldset>

      <div class="flex justify-end gap-2 py-2">
        <Button
          type="button"
          faded
          slate
          :label="t('API_KEYS.FORM.CANCEL')"
          @click="emit('close')"
        />
        <Button
          type="submit"
          data-testid="api-key-save"
          :label="t('API_KEYS.FORM.CREATE')"
          :disabled="!canSave || isSaving"
          :is-loading="isSaving"
        />
      </div>
    </form>
  </div>
</template>
