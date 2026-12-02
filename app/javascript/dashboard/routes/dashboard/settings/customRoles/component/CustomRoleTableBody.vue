<script setup>
import { useI18n } from 'vue-i18n';
import { getI18nKey } from 'dashboard/routes/dashboard/settings/helper/settingsHelper';

import Button from 'dashboard/components-next/button/Button.vue';
import { BaseTableRow, BaseTableCell } from 'dashboard/components-next/table';

defineProps({
  roles: {
    type: Array,
    required: true,
  },
  loading: {
    type: Object,
    default: () => ({}),
  },
  // Coesa: pessoas com cada perfil e "Ver como" (só Super Admin).
  agentsByRole: {
    type: Object,
    default: () => ({}),
  },
  canViewAs: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['edit', 'delete', 'viewAs']);

const { t } = useI18n();

const getFormattedPermissions = role => {
  return role.permissions
    .map(event => t(getI18nKey('CUSTOM_ROLE.PERMISSIONS', event)))
    .join(', ');
};
</script>

<template>
  <BaseTableRow
    v-for="customRole in roles"
    :key="customRole.id"
    :item="customRole"
  >
    <template #default>
      <BaseTableCell>
        <span class="text-body-main text-n-slate-12 truncate block">
          {{ customRole.name }}
        </span>
        <span class="text-xs text-n-slate-11">
          {{
            $t('CUSTOM_ROLE.LIST.AGENT_COUNT', {
              n: (agentsByRole[customRole.id] || []).length,
            })
          }}
        </span>
      </BaseTableCell>

      <BaseTableCell>
        <span class="text-body-main text-n-slate-11 truncate block">
          {{ customRole.description }}
        </span>
      </BaseTableCell>

      <BaseTableCell>
        <span class="text-body-main text-n-slate-11 block">
          {{ getFormattedPermissions(customRole) }}
        </span>
      </BaseTableCell>

      <BaseTableCell align="end" class="w-32">
        <div class="flex gap-3 justify-end flex-shrink-0">
          <Button
            v-if="canViewAs"
            v-tooltip.top="$t('AGENT_MGMT.VIEW_AS.BUTTON')"
            icon="i-lucide-eye"
            slate
            sm
            :disabled="!(agentsByRole[customRole.id] || []).length"
            @click="emit('viewAs', customRole)"
          />
          <Button
            v-tooltip.top="$t('CUSTOM_ROLE.EDIT.BUTTON_TEXT')"
            icon="i-woot-edit-pen"
            slate
            sm
            @click="emit('edit', customRole)"
          />
          <Button
            v-tooltip.top="$t('CUSTOM_ROLE.DELETE.BUTTON_TEXT')"
            icon="i-woot-bin"
            slate
            sm
            class="hover:enabled:text-n-ruby-11 hover:enabled:bg-n-ruby-2"
            :is-loading="loading[customRole.id]"
            @click="emit('delete', customRole)"
          />
        </div>
      </BaseTableCell>
    </template>
  </BaseTableRow>
</template>
