<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import Button from 'dashboard/components-next/button/Button.vue';
import PortalVisibilityFields from 'dashboard/components-next/HelpCenter/PortalVisibilityFields.vue';

const props = defineProps({
  activePortal: { type: Object, required: true },
  isFetching: { type: Boolean, default: false },
});

const emit = defineEmits(['updatePortal']);

const { t } = useI18n();

const internal = ref(false);
const teamIds = ref([]);

watch(
  () => props.activePortal,
  portal => {
    internal.value = Boolean(portal?.internal);
    teamIds.value = [...(portal?.team_ids || [])];
  },
  { immediate: true, deep: true }
);

const hasChanges = computed(
  () =>
    internal.value !== Boolean(props.activePortal?.internal) ||
    [...teamIds.value].sort().join() !==
      [...(props.activePortal?.team_ids || [])].sort().join()
);

const save = () =>
  emit('updatePortal', {
    id: props.activePortal.id,
    slug: props.activePortal.slug,
    internal: internal.value,
    team_ids: teamIds.value,
  });
</script>

<template>
  <div class="flex flex-col w-full gap-4">
    <h6 class="text-base font-medium text-n-slate-12">
      {{ t('HELP_CENTER.PORTAL_VISIBILITY.TITLE') }}
    </h6>
    <PortalVisibilityFields
      v-model:internal="internal"
      v-model:team-ids="teamIds"
    />
    <div class="flex justify-end">
      <Button
        :label="t('HELP_CENTER.PORTAL_VISIBILITY.SAVE')"
        :disabled="!hasChanges || isFetching"
        @click="save"
      />
    </div>
  </div>
</template>
