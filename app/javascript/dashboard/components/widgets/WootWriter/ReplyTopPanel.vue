<script>
import { useKeyboardEvents } from 'dashboard/composables/useKeyboardEvents';
import { REPLY_EDITOR_MODES, CHAR_LENGTH_WARNING } from './constants';
import Icon from 'dashboard/components-next/icon/Icon.vue';

export default {
  name: 'ReplyTopPanel',
  components: {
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
    COESA: the private note is used a lot, so its button lives here, always in
    sight, at the top right of the field. One click turns the note on, another
    turns it off (when replies are restricted it stays on). The whole field and
    the send button turn amber while it is on. Alt+P / Alt+L still work. The AI
    and expand actions stay in the "+" menu of ReplyBottomPanel.
  -->
  <div
    class="flex items-center gap-2 pt-1.5 ltr:pl-3 ltr:pr-2 rtl:pr-3 rtl:pl-2"
  >
    <span
      v-if="isMessageLengthReachingThreshold"
      class="flex-shrink-0 text-xs leading-6"
      :class="charLengthClass"
    >
      {{ characterLengthWarning }}
    </span>
    <button
      type="button"
      class="flex items-center flex-shrink-0 h-7 gap-1.5 ps-2.5 pe-3 text-xs font-semibold rounded-full outline outline-1 -outline-offset-1 transition-colors active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-n-amber-8 ms-auto disabled:cursor-not-allowed"
      :class="
        isOnPrivateNote
          ? 'bg-n-amber-3 text-n-amber-11 outline-n-amber-7'
          : 'text-n-slate-11 outline-n-weak hover:text-n-slate-12 hover:outline-n-strong disabled:opacity-50 disabled:hover:text-n-slate-11'
      "
      :aria-pressed="isOnPrivateNote"
      :disabled="disabled || isReplyRestricted"
      data-testid="editor-mode-note-toggle"
      @click="handleModeToggle"
    >
      <Icon icon="i-lucide-lock" class="flex-shrink-0 size-3.5" />
      {{ $t('CONVERSATION.REPLYBOX.PRIVATE_NOTE') }}
    </button>
  </div>
</template>
