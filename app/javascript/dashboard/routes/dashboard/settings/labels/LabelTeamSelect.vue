<script setup>
import { computed, onMounted, watch } from 'vue';
import { useStore, useMapGetter } from 'dashboard/composables/store';
import { useAdmin } from 'dashboard/composables/useAdmin';

const props = defineProps({
  help: { type: String, default: '' },
  // Pode escolher qualquer time ou deixar global (label_manage_all), como o administrador.
  anyTeam: { type: Boolean, default: false },
});

// Time dono da etiqueta ou da resposta pronta. Administrador pode deixar global (null);
// os demais só escolhem entre os próprios times.
const teamId = defineModel({ type: Number, default: null });

const store = useStore();
const { isAdmin } = useAdmin();
const free = computed(() => isAdmin.value || props.anyTeam);
const allTeams = useMapGetter('teams/getTeams');
const myTeams = useMapGetter('teams/getMyTeams');

const teams = computed(() => (free.value ? allTeams.value : myTeams.value));

// Quem não é administrador precisa de um time: começa com o primeiro dele.
watch(
  teams,
  list => {
    if (!free.value && teamId.value === null && list.length) {
      teamId.value = list[0].id;
    }
  },
  { immediate: true }
);

const onChange = event => {
  const { value } = event.target;
  teamId.value = value ? Number(value) : null;
};

onMounted(() => {
  store.dispatch('teams/get');
});
</script>

<template>
  <div class="w-full">
    <label>
      {{ $t('LABEL_MGMT.FORM.TEAM.LABEL') }}
      <select :value="teamId ?? ''" data-testid="label-team" @change="onChange">
        <option v-if="free" value="">
          {{ $t('LABEL_MGMT.FORM.TEAM.GLOBAL') }}
        </option>
        <option v-for="team in teams" :key="team.id" :value="team.id">
          {{ team.name }}
        </option>
      </select>
    </label>
    <p class="mt-1 mb-3 text-body-small text-n-slate-11">
      {{ help || $t('LABEL_MGMT.FORM.TEAM.HELP') }}
    </p>
  </div>
</template>
