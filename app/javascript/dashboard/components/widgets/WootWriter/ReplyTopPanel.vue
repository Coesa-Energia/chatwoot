<script>
import { useKeyboardEvents } from 'dashboard/composables/useKeyboardEvents';
import { REPLY_EDITOR_MODES, CHAR_LENGTH_WARNING } from './constants';
import EditorModeToggle from './EditorModeToggle.vue';
import Icon from 'dashboard/components-next/icon/Icon.vue';

export default {
  name: 'ReplyTopPanel',
  components: {
    EditorModeToggle,
    Icon,
  },
  props: {
    mode: {
      type: String,
      default: REPLY_EDITOR_MODES.REPLY,
    },
    isReplyRestricted: {
      type: Boolean,
      default: false,
    },
    disabled: {
      type: Boolean,
      default: false,
    },
    isMessageLengthReachingThreshold: {
      type: Boolean,
      default: () => false,
    },
    charactersRemaining: {
      type: Number,
      default: () => 0,
    },
  },
  emits: ['setReplyMode'],
  setup(props, { emit }) {
    const setReplyMode = mode => {
      emit('setReplyMode', mode);
    };
    const handleReplyClick = () => {
      if (props.isReplyRestricted) return;
      setReplyMode(REPLY_EDITOR_MODES.REPLY);
    };
    const handleNoteClick = () => {
      setReplyMode(REPLY_EDITOR_MODES.NOTE);
    };
    const handleModeToggle = () => {
      const newMode =
        props.mode === REPLY_EDITOR_MODES.REPLY
          ? REPLY_EDITOR_MODES.NOTE
          : REPLY_EDITOR_MODES.REPLY;
      setReplyMode(newMode);
    };

    const keyboardEvents = {
      'Alt+KeyP': {
        action: () => handleNoteClick(),
        allowOnFocusedInput: false,
      },
      'Alt+KeyL': {
        action: () => handleReplyClick(),
        allowOnFocusedInput: false,
      },
    };
    useKeyboardEvents(keyboardEvents);

    return {
      handleModeToggle,
      handleNoteClick,
    };
  },
  computed: {
    // When replies are restricted the editor is forced into a private note.
    isOnPrivateNote() {
      return this.isReplyRestricted || this.mode === REPLY_EDITOR_MODES.NOTE;
    },
    charLengthClass() {
      return this.charactersRemaining < 0 ? 'text-n-ruby-9' : 'text-n-slate-11';
    },
    characterLengthWarning() {
      return this.charactersRemaining < 0
        ? `${-this.charactersRemaining} ${CHAR_LENGTH_WARNING.NEGATIVE}`
        : `${this.charactersRemaining} ${CHAR_LENGTH_WARNING.UNDER_50}`;
    },
  },
};
</script>

<template>
  <!--
    COESA: the private note is used a lot, so it lives here, always in sight:
    on a reply this row holds the "Nota interna" button, and on a note the
    same spot shows the note line that leads back. Alt+P / Alt+L still work.
    The AI and expand actions stay in the "+" menu of ReplyBottomPanel.
  -->
  <div class="flex items-center gap-2 pt-1 ltr:pl-3 ltr:pr-2 rtl:pr-3 rtl:pl-2">
    <EditorModeToggle
      v-if="isOnPrivateNote"
      :disabled="disabled"
      :is-reply-restricted="isReplyRestricted"
      @toggle-mode="handleModeToggle"
    />
    <button
      v-else
      type="button"
      class="flex items-center h-6 gap-1.5 text-xs font-medium rounded-md text-n-slate-11 transition-colors hover:text-n-amber-11 focus-visible:outline-none focus-visible:text-n-amber-11 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:text-n-slate-11"
      :disabled="disabled"
      data-testid="editor-mode-note-open"
      @click="handleNoteClick"
    >
      <Icon icon="i-lucide-lock" class="flex-shrink-0 size-3.5" />
      {{ $t('CONVERSATION.REPLYBOX.PRIVATE_NOTE') }}
    </button>
    <span
      v-if="isMessageLengthReachingThreshold"
      class="flex-shrink-0 text-xs leading-6 ms-auto"
      :class="charLengthClass"
    >
      {{ characterLengthWarning }}
    </span>
  </div>
</template>
