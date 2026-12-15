<script setup>
import Icon from 'dashboard/components-next/icon/Icon.vue';
import NextButton from 'dashboard/components-next/button/Button.vue';

// COESA: the Reply / Private note tabs gave way to the "Nota interna" button
// of ReplyTopPanel. This is the slim line that marks an open private note, in
// the same spot as that button; the parent renders it only in note mode.
defineProps({
  disabled: {
    type: Boolean,
    default: false,
  },
  // Replies are not allowed, so there is no reply mode to go back to.
  isReplyRestricted: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['toggleMode']);
</script>

<template>
  <div
    class="flex items-center flex-1 min-w-0 h-6 gap-1.5 text-xs font-medium text-n-amber-11"
    data-testid="editor-mode-note"
  >
    <Icon icon="i-lucide-lock" class="flex-shrink-0 size-3.5" />
    <span class="min-w-0 truncate">
      {{ $t('CONVERSATION.REPLYBOX.PRIVATE_NOTE') }}
    </span>
    <NextButton
      v-if="!isReplyRestricted"
      v-tooltip.top="$t('CONVERSATION.REPLYBOX.BACK_TO_REPLY')"
      :aria-label="$t('CONVERSATION.REPLYBOX.BACK_TO_REPLY')"
      icon="i-lucide-x"
      ghost
      slate
      xs
      :disabled="disabled"
      class="flex-shrink-0 ms-auto"
      data-testid="editor-mode-reply"
      @click="emit('toggleMode')"
    />
  </div>
</template>
