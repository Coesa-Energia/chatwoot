<script setup>
import { computed, ref } from 'vue';
import { vOnClickOutside } from '@vueuse/components';
import { useMapGetter } from 'dashboard/composables/store';
import { usePolicy } from 'dashboard/composables/usePolicy';
import { useKeyboardEvents } from 'dashboard/composables/useKeyboardEvents';
import { CONTACT_MERGE_DELETE_PERMISSION } from 'dashboard/constants/permissions';
import NextButton from 'dashboard/components-next/button/Button.vue';
import OpenConversationMenu from 'dashboard/components-next/Contacts/OpenConversationMenu.vue';
import VoiceCallButton from 'dashboard/components-next/Contacts/VoiceCallButton.vue';
import ContactMergeModal from 'dashboard/modules/contact/ContactMergeModal.vue';
import ContactDeleteModal from 'dashboard/modules/contact/ContactDeleteModal.vue';
import ViewAllConversations from './ViewAllConversations.vue';

// COESA: one "more" menu holds the contact actions that used to be a row of icon-only buttons,
// so the contact block shows few options at first sight (like WhatsApp contact info).
defineProps({
  contact: {
    type: Object,
    required: true,
  },
});

const emit = defineEmits(['edit', 'deleted']);

const { checkPermissions } = usePolicy();
const canMergeOrDelete = computed(() =>
  checkPermissions(['administrator', CONTACT_MERGE_DELETE_PERMISSION])
);

const uiFlags = useMapGetter('contacts/getUIFlags');
const currentChat = useMapGetter('getSelectedChat');

const isOpen = ref(false);

const toggleMenu = () => {
  isOpen.value = !isOpen.value;
};

const closeMenu = () => {
  isOpen.value = false;
};

useKeyboardEvents({
  Escape: {
    action: closeMenu,
    allowOnFocusedInput: true,
  },
});
</script>

<template>
  <div v-on-click-outside="closeMenu" class="relative flex-shrink-0">
    <NextButton
      v-tooltip.top-end="$t('CONTACT_PANEL.CONTACT_ACTIONS')"
      :aria-label="$t('CONTACT_PANEL.CONTACT_ACTIONS')"
      :aria-expanded="isOpen"
      icon="i-lucide-ellipsis-vertical"
      ghost
      slate
      sm
      data-testid="contact-actions-toggle"
      @click="toggleMenu"
    />
    <!-- Closed means invisible, not removed: each item owns a popover or dialog that opens after
      the menu closes and stays anchored to the item. data-escape-owner keeps Escape from closing
      the conversation while the menu is open. -->
    <div
      class="absolute z-20 flex flex-col w-56 gap-1 p-2 mt-1 shadow-lg end-0 top-full rounded-xl bg-n-alpha-3 backdrop-blur-[100px] outline outline-1 outline-n-container"
      :class="{ invisible: !isOpen }"
      :data-escape-owner="isOpen || null"
      data-testid="contact-actions-menu"
      @click="closeMenu"
    >
      <OpenConversationMenu :contact-id="contact.id" class="w-full">
        <template #trigger>
          <NextButton
            :label="$t('CONTACTS_LAYOUT.OPEN_CONVERSATION.BUTTON')"
            icon="i-ph-chat-circle-dots"
            ghost
            slate
            sm
            start
            class="w-full !rounded-lg"
          />
        </template>
      </OpenConversationMenu>
      <ViewAllConversations />
      <VoiceCallButton
        :phone="contact.phone_number"
        :contact-id="contact.id"
        :conversation-id="currentChat?.id"
        :label="$t('CONTACT_PANEL.CALL')"
        icon="i-ph-phone"
        ghost
        slate
        start
        class="w-full !rounded-lg"
      />
      <NextButton
        :label="$t('EDIT_CONTACT.BUTTON_LABEL')"
        icon="i-ph-pencil-simple"
        ghost
        slate
        sm
        start
        class="w-full !rounded-lg"
        data-testid="contact-action-edit"
        @click="emit('edit')"
      />
      <ContactMergeModal
        v-if="canMergeOrDelete"
        :primary-contact="contact"
        class="w-full"
      >
        <template #trigger>
          <NextButton
            :label="$t('CONTACT_PANEL.MERGE_CONTACT')"
            icon="i-ph-arrows-merge"
            ghost
            slate
            sm
            start
            class="w-full !rounded-lg"
            :disabled="uiFlags.isMerging"
          />
        </template>
      </ContactMergeModal>
      <ContactDeleteModal
        v-if="canMergeOrDelete"
        :contact="contact"
        class="w-full"
        @deleted="emit('deleted')"
      >
        <template #trigger>
          <NextButton
            :label="$t('DELETE_CONTACT.BUTTON_LABEL')"
            icon="i-ph-trash"
            ghost
            ruby
            sm
            start
            class="w-full !rounded-lg"
            :disabled="uiFlags.isDeleting"
            data-testid="contact-action-delete"
          />
        </template>
      </ContactDeleteModal>
    </div>
  </div>
</template>
