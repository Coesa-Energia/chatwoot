<script setup>
import { onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMapGetter, useStore } from 'dashboard/composables/store.js';

import Switch from 'dashboard/components-next/switch/Switch.vue';

// Coesa: wiki interna — o portal sai da internet e só a equipe (ou os times marcados) lê, dentro do painel.
const internal = defineModel('internal', { type: Boolean, default: false });
const teamIds = defineModel('teamIds', { type: Array, default: () => [] });

const { t } = useI18n();
const store = useStore();
const teams = useMapGetter('teams/getTeams');

onMounted(() => store.dispatch('teams/get'));
</script>

<template>
  <div class="flex flex-col w-full gap-4">
    <div class="flex items-center justify-between w-full gap-4">
      <div class="flex flex-col gap-1">
        <span class="text-sm font-medium text-n-slate-12">
          {{ t('HELP_CENTER.PORTAL_VISIBILITY.INTERNAL.LABEL') }}
        </span>
        <span class="text-sm text-n-slate-11">
          {{
            internal
              ? t('HELP_CENTER.PORTAL_VISIBILITY.INTERNAL.ON')
              : t('HELP_CENTER.PORTAL_VISIBILITY.INTERNAL.OFF')
          }}
        </span>
      </div>
      <Switch v-model="internal" data-testid="portal-internal" />
    </div>
    <fieldset v-if="internal" class="flex flex-col gap-2">
      <legend class="mb-1 text-sm font-medium text-n-slate-12">
        {{ t('HELP_CENTER.PORTAL_VISIBILITY.TEAMS.LABEL') }}
      </legend>
      <div class="flex flex-wrap gap-x-5 gap-y-2">
        <label
          v-for="team in teams"
          :key="team.id"
          class="flex items-center gap-2 mb-0 text-sm text-n-slate-12"
        >
          <input
            v-model="teamIds"
            type="checkbox"
            class="!m-0"
            :value="team.id"
          />
          {{ team.name }}
        </label>
      </div>
      <span class="text-sm text-n-slate-11">
        {{
          teamIds.length
            ? t('HELP_CENTER.PORTAL_VISIBILITY.TEAMS.SELECTED')
            : t('HELP_CENTER.PORTAL_VISIBILITY.TEAMS.EVERYONE')
        }}
      </span>
    </fieldset>
  </div>
</template>
