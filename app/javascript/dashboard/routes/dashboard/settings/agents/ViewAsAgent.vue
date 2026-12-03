<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import AgentsAPI from 'dashboard/api/agents';
import Avatar from 'next/avatar/Avatar.vue';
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
const copied = ref(false);

const selectedAgent = computed(() =>
  props.agents.find(agent => agent.id === selectedId.value)
);

const selectAgent = id => {
  selectedId.value = id;
  link.value = '';
  copied.value = false;
};

const fetchLink = async () => {
  if (link.value) return link.value;
  isLoading.value = true;
  try {
    const { data } = await AgentsAPI.impersonationLink(selectedId.value);
    link.value = data.url;
    return link.value;
  } catch {
    useAlert(t('AGENT_MGMT.VIEW_AS.ERROR'));
    return null;
  } finally {
    isLoading.value = false;
  }
};

// Um clique: gera (se preciso) e copia, para colar na janela anônima.
const copyLink = async () => {
  const url = await fetchLink();
  if (!url) return;
  await copyTextToClipboard(url);
  copied.value = true;
  useAlert(t('AGENT_MGMT.VIEW_AS.COPIED'));
};

const openHere = async () => {
  const url = await fetchLink();
  if (url) window.location.href = url;
};
</script>

<template>
  <div class="flex flex-col gap-5 p-6">
    <div class="flex flex-col gap-1">
      <h2 class="text-heading-2 text-n-slate-12">
        {{ title || t('AGENT_MGMT.VIEW_AS.TITLE') }}
      </h2>
      <p class="text-sm text-n-slate-11">
        {{ t('AGENT_MGMT.VIEW_AS.DESCRIPTION') }}
      </p>
    </div>

    <p v-if="!agents.length" class="text-sm text-n-slate-11">
      {{ t('AGENT_MGMT.VIEW_AS.NO_AGENTS') }}
    </p>

    <div v-else class="flex flex-col gap-2">
      <button
        v-for="agent in agents"
        :key="agent.id"
        type="button"
        class="flex items-center gap-3 p-3 text-left rounded-xl outline outline-1 transition-colors"
        :class="
          agent.id === selectedId
            ? 'outline-n-brand bg-n-brand/5'
            : 'outline-n-weak hover:outline-n-slate-6'
        "
        @click="selectAgent(agent.id)"
      >
        <Avatar :src="agent.thumbnail" :name="agent.name" :size="36" />
        <span class="flex flex-col min-w-0">
          <span class="text-sm font-medium truncate text-n-slate-12">
            {{ agent.name }}
          </span>
          <span class="text-xs truncate text-n-slate-11">
            {{ agent.email }}
          </span>
        </span>
        <span
          v-if="agent.id === selectedId && agents.length > 1"
          class="ml-auto i-lucide-check size-4 text-n-brand"
        />
      </button>
    </div>

    <div
      class="flex gap-3 p-3 text-sm rounded-xl bg-n-amber-2 outline outline-1 outline-n-amber-5 text-n-amber-11"
    >
      <span class="i-lucide-triangle-alert size-4 shrink-0 mt-0.5" />
      <ul class="flex flex-col gap-1">
        <li>{{ t('AGENT_MGMT.VIEW_AS.TIP_INCOGNITO') }}</li>
        <li>{{ t('AGENT_MGMT.VIEW_AS.TIP_REAL') }}</li>
        <li>{{ t('AGENT_MGMT.VIEW_AS.TIP_EXPIRES') }}</li>
      </ul>
    </div>

    <div class="flex flex-wrap items-center justify-end gap-2">
      <Button
        faded
        slate
        :label="t('AGENT_MGMT.VIEW_AS.CLOSE')"
        @click="emit('close')"
      />
      <Button
        faded
        slate
        :label="t('AGENT_MGMT.VIEW_AS.OPEN_HERE')"
        :disabled="!selectedAgent || isLoading"
        @click="openHere"
      />
      <Button
        :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
        :label="
          copied
            ? t('AGENT_MGMT.VIEW_AS.COPIED_SHORT')
            : t('AGENT_MGMT.VIEW_AS.COPY')
        "
        :disabled="!selectedAgent"
        :is-loading="isLoading"
        data-testid="view-as-generate"
        @click="copyLink"
      />
    </div>
  </div>
</template>
