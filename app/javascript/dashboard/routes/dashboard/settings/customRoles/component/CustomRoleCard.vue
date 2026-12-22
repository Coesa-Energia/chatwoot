<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { groupRolePermissions } from 'dashboard/helper/permissionsHelper';

import Avatar from 'next/avatar/Avatar.vue';
import Button from 'dashboard/components-next/button/Button.vue';

const props = defineProps({
  role: { type: Object, required: true },
  isDeleting: { type: Boolean, default: false },
  // Coesa: pessoas com o perfil e "Ver como" (só Super Admin).
  agents: { type: Array, default: () => [] },
  canViewAs: { type: Boolean, default: false },
});

const emit = defineEmits(['edit', 'delete', 'viewAs']);

const MAX_AVATARS = 4;

const { t } = useI18n();

const agentNames = computed(() =>
  props.agents.map(agent => agent.name).join(', ')
);

const groups = computed(() =>
  groupRolePermissions(props.role.permissions).map(({ key, permissions }) => ({
    key,
    text: permissions
      .map(permission =>
        t(`CUSTOM_ROLE.PERMISSIONS.${permission.toUpperCase()}`)
      )
      .join(' · '),
  }))
);
</script>

<template>
  <li
    class="flex flex-col gap-4 p-5 rounded-xl bg-n-solid-1 outline outline-1 outline-n-weak"
  >
    <div class="flex items-start justify-between gap-4">
      <div class="flex flex-col min-w-0 gap-1">
        <h3 class="text-base font-medium break-words text-n-slate-12">
          {{ role.name }}
        </h3>
        <p class="mb-0 text-sm break-words text-n-slate-11">
          {{ role.description }}
        </p>
      </div>
      <div class="flex gap-2 shrink-0">
        <Button
          v-if="canViewAs"
          v-tooltip.top="$t('AGENT_MGMT.VIEW_AS.BUTTON')"
          :aria-label="$t('AGENT_MGMT.VIEW_AS.BUTTON')"
          icon="i-lucide-eye"
          slate
          sm
          :disabled="!agents.length"
          @click="emit('viewAs', role)"
        />
        <Button
          v-tooltip.top="$t('CUSTOM_ROLE.EDIT.BUTTON_TEXT')"
          :aria-label="$t('CUSTOM_ROLE.EDIT.BUTTON_TEXT')"
          icon="i-woot-edit-pen"
          slate
          sm
          @click="emit('edit', role)"
        />
        <Button
          v-tooltip.top="$t('CUSTOM_ROLE.DELETE.BUTTON_TEXT')"
          :aria-label="$t('CUSTOM_ROLE.DELETE.BUTTON_TEXT')"
          icon="i-woot-bin"
          slate
          sm
          class="hover:enabled:text-n-ruby-11 hover:enabled:bg-n-ruby-2"
          :is-loading="isDeleting"
          @click="emit('delete', role)"
        />
      </div>
    </div>

    <dl class="flex flex-col gap-2 mb-0 text-sm">
      <div
        v-for="group in groups"
        :key="group.key"
        class="flex flex-col sm:flex-row sm:gap-4"
      >
        <dt class="font-normal sm:w-44 shrink-0 text-n-slate-11">
          {{ $t(`CUSTOM_ROLE.PERMISSION_GROUPS.${group.key}`) }}
        </dt>
        <dd class="min-w-0 mb-0 text-n-slate-12">{{ group.text }}</dd>
      </div>
    </dl>

    <div
      v-tooltip.top-start="agentNames"
      class="flex items-center self-start gap-2 text-xs text-n-slate-11"
    >
      <div v-if="agents.length" class="flex -space-x-1.5 rtl:space-x-reverse">
        <Avatar
          v-for="agent in agents.slice(0, MAX_AVATARS)"
          :key="agent.id"
          :src="agent.thumbnail"
          :name="agent.name"
          :size="22"
          rounded-full
        />
      </div>
      {{ $t('CUSTOM_ROLE.LIST.AGENT_COUNT', { n: agents.length }) }}
    </div>
  </li>
</template>
