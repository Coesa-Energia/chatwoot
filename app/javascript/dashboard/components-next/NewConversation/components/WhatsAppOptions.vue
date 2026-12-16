<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMapGetter } from 'dashboard/composables/store';

import Button from 'dashboard/components-next/button/Button.vue';
import TeleportWithDirection from 'dashboard/components-next/TeleportWithDirection.vue';
import TemplatesModal from 'dashboard/components/widgets/conversation/WhatsappTemplates/Modal.vue';

defineProps({
  inboxId: {
    type: Number,
    required: true,
  },
  contactName: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['sendMessage']);

const { t } = useI18n();
const inboxesUiFlags = useMapGetter('inboxes/getUIFlags');
const isModalOpen = ref(false);

// Gates the trigger while ComposeConversation's on-open refetch is in flight,
// so an agent can't open the picker before a stale template list is refreshed.
const isRefreshingTemplates = computed(() => inboxesUiFlags.value.isFetching);

const handleSendMessage = payload => {
  isModalOpen.value = false;
  emit('sendMessage', payload);
};
</script>

<template>
  <Button
    icon="i-ri-whatsapp-line"
    :label="t('COMPOSE_NEW_CONVERSATION.FORM.WHATSAPP_OPTIONS.LABEL')"
    color="slate"
    size="sm"
    :disabled="isRefreshingTemplates"
    class="!text-xs font-medium"
    @click="isModalOpen = true"
  />
  <TeleportWithDirection to="body">
    <!-- data-popover-content keeps the "new conversation" popover open behind the modal. -->
    <div data-popover-content class="relative z-[9999]">
      <TemplatesModal
        v-model:show="isModalOpen"
        :inbox-id="inboxId"
        :contact-name="contactName"
        @on-send="handleSendMessage"
      />
    </div>
  </TeleportWithDirection>
</template>
