<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import AgentsAPI from 'dashboard/api/agents';
import Button from 'dashboard/components-next/button/Button.vue';

// "Ver como": gera o link de acesso como outro agente (só Super Admin; o servidor confere).
// Quem usa o link entra de verdade como a pessoa: o que fizer conta como ela e fica registrado.
const props = defineProps({
  // Agentes que podem ser escolhidos (um só = sem seletor).
  agents: { type: Array, default: () => [] },
  title: { type: String, default: '' },
});
const emit = defineEmits(['close']);
const { t } = useI18n();

const selectedId = ref(props.agents[0]?.id);
const link = ref('');
const isLoading = ref(false);

const selectedAgent = computed(() =>
  props.agents.find(agent => agent.id === selectedId.value)
);

const generateLink = async () => {
  isLoading.value = true;
  link.value = '';
  try {
    const { data } = await AgentsAPI.impersonationLink(selectedId.value);
    link.value = data.url;
  } catch {
    useAlert(t('AGENT_MGMT.VIEW_AS.ERROR'));
  } finally {
    isLoading.value = false;
  }
};

const copyLink = async () => {
  await copyTextToClipboard(link.value);
  useAlert(t('AGENT_MGMT.VIEW_AS.COPIED'));
};

const openHere = () => {
  window.location.href = link.value;
};
</script>

<template>
  <div class="flex flex-col h-auto overflow-auto">
    <woot-modal-header
      :header-title="title || t('AGENT_MGMT.VIEW_AS.TITLE')"
      :header-content="t('AGENT_MGMT.VIEW_AS.DESCRIPTION')"
    />
    <div class="flex flex-col gap-4">
      <label v-if="agents.length > 1">
        {{ t('AGENT_MGMT.VIEW_AS.PICK_AGENT') }}
        <select v-model="selectedId" @change="link = ''">
          <option v-for="agent in agents" :key="agent.id" :value="agent.id">
            {{ agent.name }} ({{ agent.email }})
          </option>
        </select>
      </label>
      <p v-else-if="selectedAgent" class="text-sm text-n-slate-12">
        {{ selectedAgent.name }} ({{ selectedAgent.email }})
      </p>
      <p v-else class="text-sm text-n-slate-11">
        {{ t('AGENT_MGMT.VIEW_AS.NO_AGENTS') }}
      </p>

      <ul class="list-disc ltr:pl-4 rtl:pr-4 text-sm text-n-slate-11">
        <li>{{ t('AGENT_MGMT.VIEW_AS.TIP_INCOGNITO') }}</li>
        <li>{{ t('AGENT_MGMT.VIEW_AS.TIP_REAL') }}</li>
        <li>{{ t('AGENT_MGMT.VIEW_AS.TIP_EXPIRES') }}</li>
      </ul>

      <div
        v-if="link"
        class="p-2 text-xs break-all rounded-lg bg-n-alpha-black2 text-n-slate-12"
        data-testid="view-as-link"
      >
        {{ link }}
      </div>

      <div class="flex flex-wrap justify-end gap-2 py-2">
        <Button
          faded
          slate
          :label="t('AGENT_MGMT.VIEW_AS.CLOSE')"
          @click="emit('close')"
        />
        <template v-if="link">
          <Button
            faded
            slate
            :label="t('AGENT_MGMT.VIEW_AS.OPEN_HERE')"
            @click="openHere"
          />
          <Button
            icon="i-lucide-copy"
            :label="t('AGENT_MGMT.VIEW_AS.COPY')"
            @click="copyLink"
          />
        </template>
        <Button
          v-else
          icon="i-lucide-eye"
          :label="t('AGENT_MGMT.VIEW_AS.GENERATE')"
          :disabled="!selectedAgent"
          :is-loading="isLoading"
          data-testid="view-as-generate"
          @click="generateLink"
        />
      </div>
    </div>
  </div>
</template>
