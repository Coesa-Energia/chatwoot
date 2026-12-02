<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import { isTemplateInGroup } from 'dashboard/helper/templateGroups';

const props = defineProps({
  group: { type: Object, default: null },
  teams: { type: Array, default: () => [] },
  inboxes: { type: Array, default: () => [] },
  // [{ name, category }] sem repetição, de todas as caixas do WhatsApp.
  templates: { type: Array, default: () => [] },
  isSaving: { type: Boolean, default: false },
});

const emit = defineEmits(['save', 'close']);
const { t } = useI18n();

const name = ref(props.group?.name || '');
const description = ref(props.group?.description || '');
const teamIds = ref([...(props.group?.team_ids || [])]);
const inboxIds = ref([...(props.group?.inbox_ids || [])]);
const templateNames = ref([...(props.group?.template_names || [])]);
const prefixesText = ref((props.group?.name_prefixes || []).join(', '));
const search = ref('');

const prefixes = computed(() =>
  prefixesText.value
    .split(',')
    .map(prefix => prefix.trim().toLowerCase())
    .filter(Boolean)
);
const draftGroup = computed(() => ({
  template_names: templateNames.value,
  name_prefixes: prefixes.value,
}));
const matchesPrefix = templateName =>
  prefixes.value.some(prefix => templateName.startsWith(prefix));
const selectedCount = computed(
  () =>
    props.templates.filter(tpl => isTemplateInGroup(draftGroup.value, tpl.name))
      .length
);
const visibleTemplates = computed(() => {
  const query = search.value.trim().toLowerCase();
  return query
    ? props.templates.filter(tpl => tpl.name.includes(query))
    : props.templates;
});

const save = () =>
  emit('save', {
    name: name.value.trim(),
    description: description.value.trim(),
    team_ids: teamIds.value,
    inbox_ids: inboxIds.value,
    template_names: templateNames.value,
    name_prefixes: prefixes.value,
  });
</script>

<template>
  <div class="flex flex-col h-auto overflow-auto">
    <woot-modal-header
      :header-title="
        group
          ? t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.EDIT_TITLE')
          : t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.ADD_TITLE')
      "
    />
    <form class="flex flex-col gap-3 w-full" @submit.prevent="save">
      <label>
        {{ t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.NAME') }}
        <input
          v-model="name"
          type="text"
          data-testid="template-group-name"
          :placeholder="
            t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.NAME_PLACEHOLDER')
          "
        />
      </label>
      <label>
        {{ t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.DESCRIPTION') }}
        <input v-model="description" type="text" />
      </label>

      <fieldset>
        <legend class="text-sm">
          {{ t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.TEAMS') }}
        </legend>
        <p class="text-xs text-n-slate-11 mb-1">
          {{ t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.TEAMS_HELP') }}
        </p>
        <div class="flex flex-wrap gap-x-4 gap-y-1">
          <label
            v-for="team in teams"
            :key="team.id"
            class="flex items-center gap-1.5 text-sm font-normal"
          >
            <input v-model="teamIds" type="checkbox" :value="team.id" />
            {{ team.name }}
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend class="text-sm">
          {{ t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.INBOXES') }}
        </legend>
        <p class="text-xs text-n-slate-11 mb-1">
          {{ t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.INBOXES_HELP') }}
        </p>
        <div class="flex flex-wrap gap-x-4 gap-y-1">
          <label
            v-for="inbox in inboxes"
            :key="inbox.id"
            class="flex items-center gap-1.5 text-sm font-normal"
          >
            <input v-model="inboxIds" type="checkbox" :value="inbox.id" />
            {{ inbox.name }}
          </label>
        </div>
      </fieldset>

      <label>
        {{ t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.PREFIXES') }}
        <input
          v-model="prefixesText"
          type="text"
          data-testid="template-group-prefixes"
          :placeholder="
            t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.PREFIXES_PLACEHOLDER')
          "
        />
        <span class="text-xs text-n-slate-11">
          {{ t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.PREFIXES_HELP') }}
        </span>
      </label>

      <div>
        <div class="flex items-center justify-between mb-1">
          <span class="text-sm">
            {{ t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.TEMPLATES') }}
          </span>
          <span class="text-xs text-n-slate-11">
            {{
              t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.SELECTED', {
                n: selectedCount,
              })
            }}
          </span>
        </div>
        <input
          v-model="search"
          type="search"
          :placeholder="
            t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.TEMPLATES_SEARCH')
          "
        />
        <div
          class="max-h-56 overflow-y-auto rounded-lg outline outline-1 outline-n-weak p-2 flex flex-col gap-1"
        >
          <label
            v-for="tpl in visibleTemplates"
            :key="tpl.name"
            class="flex items-center gap-2 text-sm font-normal"
          >
            <input
              v-if="matchesPrefix(tpl.name)"
              type="checkbox"
              checked
              disabled
            />
            <input
              v-else
              v-model="templateNames"
              type="checkbox"
              :value="tpl.name"
            />
            <span class="truncate">{{ tpl.name }}</span>
            <span class="text-xs text-n-slate-11">{{ tpl.category }}</span>
            <span
              v-if="matchesPrefix(tpl.name)"
              class="text-xs text-n-slate-10"
            >
              · {{ t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.BY_PREFIX') }}
            </span>
          </label>
        </div>
      </div>

      <div class="flex justify-end gap-2 py-2">
        <Button
          type="button"
          faded
          slate
          :label="t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.CANCEL')"
          @click="emit('close')"
        />
        <Button
          type="submit"
          :label="t('WHATSAPP_TEMPLATE_MGMT.GROUPS.FORM.SAVE')"
          :disabled="!name.trim() || isSaving"
          :is-loading="isSaving"
        />
      </div>
    </form>
  </div>
</template>
