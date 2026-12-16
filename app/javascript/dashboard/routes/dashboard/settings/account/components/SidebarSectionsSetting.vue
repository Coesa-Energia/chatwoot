<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAccount } from 'dashboard/composables/useAccount';
import { useAlert } from 'dashboard/composables';
import {
  MORE_GROUP_SECTIONS,
  SECTION_PLACEMENTS,
  sectionPlacement,
} from 'dashboard/components-next/sidebar/moreGroup';
import SectionLayout from './SectionLayout.vue';

// Coesa: onde cada página aparece no menu lateral (vale para todos da conta).
const { t } = useI18n();
const { currentAccount, updateAccount } = useAccount();

const SECTION_LABELS = {
  Companies: 'SIDEBAR.COMPANIES',
  Reports: 'SIDEBAR.REPORTS',
  Campaigns: 'SIDEBAR.CAMPAIGNS',
  Captain: 'SIDEBAR.CAPTAIN',
  Portals: 'SIDEBAR.HELP_CENTER.TITLE',
};

const placements = computed(
  () => currentAccount.value?.settings?.sidebar_sections || {}
);
const options = computed(() =>
  Object.values(SECTION_PLACEMENTS).map(value => ({
    value,
    label: t(
      `GENERAL_SETTINGS.FORM.SIDEBAR_SECTIONS.PLACEMENTS.${value.toUpperCase()}`
    ),
  }))
);

const updatePlacement = async (name, placement) => {
  try {
    await updateAccount({
      sidebar_sections: { ...placements.value, [name]: placement },
    });
    useAlert(t('GENERAL_SETTINGS.FORM.SIDEBAR_SECTIONS.API.SUCCESS'));
  } catch {
    useAlert(t('GENERAL_SETTINGS.FORM.SIDEBAR_SECTIONS.API.ERROR'));
  }
};
</script>

<template>
  <SectionLayout
    :title="t('GENERAL_SETTINGS.FORM.SIDEBAR_SECTIONS.TITLE')"
    :description="t('GENERAL_SETTINGS.FORM.SIDEBAR_SECTIONS.NOTE')"
    with-border
  >
    <div class="flex flex-col divide-y divide-n-weak">
      <label
        v-for="name in MORE_GROUP_SECTIONS"
        :key="name"
        class="flex items-center justify-between gap-4 py-2 mb-0 text-sm text-n-slate-12"
      >
        {{ t(SECTION_LABELS[name]) }}
        <select
          :value="sectionPlacement(name, placements)"
          class="!w-56 !mb-0"
          :data-testid="`sidebar-section-${name}`"
          @change="updatePlacement(name, $event.target.value)"
        >
          <option
            v-for="option in options"
            :key="option.value"
            :value="option.value"
          >
            {{ option.label }}
          </option>
        </select>
      </label>
    </div>
  </SectionLayout>
</template>
