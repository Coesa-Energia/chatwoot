<script>
import { ref } from 'vue';
import { useUISettings } from 'dashboard/composables/useUISettings';
import { useKeyboardEvents } from 'dashboard/composables/useKeyboardEvents';
import { useCaptain } from 'dashboard/composables/useCaptain';
import { useTrack } from 'dashboard/composables';
import FileUpload from 'vue-upload-component';
import * as ActiveStorage from 'activestorage';
import inboxMixin from 'shared/mixins/inboxMixin';
import { vOnClickOutside } from '@vueuse/components';
import { FEATURE_FLAGS } from 'dashboard/featureFlags';
import { CAPTAIN_EVENTS } from 'dashboard/helper/AnalyticsHelper/events';
import { getAllowedFileTypesByChannel } from '@chatwoot/utils';
import VideoCallButton from '../VideoCallButton.vue';
import RequestContactInfoButton from '../RequestContactInfoButton.vue';
import { INBOX_TYPES } from 'dashboard/helper/inbox';
import { mapGetters } from 'vuex';
import NextButton from 'dashboard/components-next/button/Button.vue';
import DropdownMenu from 'dashboard/components-next/dropdown-menu/DropdownMenu.vue';
import CopilotMenuBar from './CopilotMenuBar.vue';
import { REPLY_EDITOR_MODES } from './constants';

// COESA: actions of the "+" menu, the ones that left the top panel and the toolbar.
const MORE_MENU_ACTIONS = {
  PRIVATE_NOTE: 'private_note',
  CANNED_RESPONSES: 'canned_responses',
  SIGNATURE: 'signature',
  COPILOT: 'copilot',
  EXPAND_EDITOR: 'expand_editor',
};

export default {
  name: 'ReplyBottomPanel',
  components: {
    NextButton,
    FileUpload,
    VideoCallButton,
    RequestContactInfoButton,
    DropdownMenu,
    CopilotMenuBar,
  },
  directives: {
    // Not v-on-clickaway: it checks the target after the clicked menu entry
    // has left the DOM, so it would close the AI menu that entry just opened.
    OnClickOutside: vOnClickOutside,
  },
  mixins: [inboxMixin],
  props: {
    isNote: {
      type: Boolean,
      default: false,
    },
    onSend: {
      type: Function,
      default: () => {},
    },
    sendButtonText: {
      type: String,
      default: '',
    },
    recordingAudioDurationText: {
      type: String,
      default: '00:00',
    },
    // inbox prop is used in /mixins/inboxMixin,
    // remove this props when refactoring to composable if not needed
    // eslint-disable-next-line vue/no-unused-properties
    inbox: {
      type: Object,
      default: () => ({}),
    },
    showFileUpload: {
      type: Boolean,
      default: false,
    },
    showAudioRecorder: {
      type: Boolean,
      default: false,
    },
    onFileUpload: {
      type: Function,
      default: () => {},
    },
    toggleEmojiPicker: {
      type: Function,
      default: () => {},
    },
    toggleAudioRecorder: {
      type: Function,
      default: () => {},
    },
    toggleAudioRecorderPlayPause: {
      type: Function,
      default: () => {},
    },
    isRecordingAudio: {
      type: Boolean,
      default: false,
    },
    recordingAudioState: {
      type: String,
      default: '',
    },
    isSendDisabled: {
      type: Boolean,
      default: false,
    },
    isOnPrivateNote: {
      type: Boolean,
      default: false,
    },
    enableMultipleFileUpload: {
      type: Boolean,
      default: true,
    },
    enableWhatsAppTemplates: {
      type: Boolean,
      default: false,
    },
    enableContentTemplates: {
      type: Boolean,
      default: false,
    },
    conversationId: {
      type: Number,
      required: true,
    },
    message: {
      type: String,
      default: '',
    },
    // Signature-aware emptiness, computed by the parent for the AI menu.
    hasContent: {
      type: Boolean,
      default: false,
    },
    newConversationModalActive: {
      type: Boolean,
      default: false,
    },
    portalSlug: {
      type: String,
      required: true,
    },
    conversationType: {
      type: String,
      default: '',
    },
    isEditorDisabled: {
      type: Boolean,
      default: false,
    },
  },
  emits: [
    'toggleInsertArticle',
    'selectWhatsappTemplate',
    'selectContentTemplate',
    'requestContactInfoTemplate',
    'openCannedResponses',
    'setReplyMode',
    'toggleEditorSize',
    'executeCopilotAction',
  ],
  setup(props) {
    const { setSignatureFlagForInbox, fetchSignatureFlagFromUISettings } =
      useUISettings();
    const { captainTasksEnabled } = useCaptain();

    const uploadRef = ref(false);

    const keyboardEvents = {
      '$mod+Alt+KeyA': {
        action: () => {
          // Skip if editor is disabled (e.g., WhatsApp 24-hour window expired)
          if (props.isEditorDisabled) return;

          // TODO: This is really hacky, we need to replace the file picker component with
          // a custom one, where the logic and the component markup is isolated.
          // Once we have the custom component, we can remove the hacky logic below.

          const uploadTriggerButton = document.querySelector(
            '#conversationAttachment'
          );
          if (uploadTriggerButton) uploadTriggerButton.click();
        },
        allowOnFocusedInput: true,
      },
    };

    useKeyboardEvents(keyboardEvents);

    return {
      setSignatureFlagForInbox,
      fetchSignatureFlagFromUISettings,
      captainTasksEnabled,
      uploadRef,
    };
  },
  data() {
    return {
      showMoreMenu: false,
      showCopilotMenu: false,
    };
  },
  computed: {
    ...mapGetters({
      accountId: 'getCurrentAccountId',
      isFeatureEnabledonAccount: 'accounts/isFeatureEnabledonAccount',
      uiFlags: 'integrations/getUIFlags',
    }),
    wrapClass() {
      return {
        'is-note-mode': this.isNote,
      };
    },
    showAttachButton() {
      if (this.isEditorDisabled) return false;
      return this.showFileUpload || this.isNote;
    },
    showAudioRecorderButton() {
      if (this.isEditorDisabled) return false;
      if (this.isALineChannel || this.isATiktokChannel) {
        return false;
      }
      // Disable audio recorder for safari browser as recording is not supported
      // const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(
      //   navigator.userAgent
      // );

      return (
        this.isFeatureEnabledonAccount(
          this.accountId,
          FEATURE_FLAGS.VOICE_RECORDER
        ) && this.showAudioRecorder
        // !isSafari
      );
    },
    showAudioPlayStopButton() {
      if (this.isEditorDisabled) return false;
      return this.showAudioRecorder && this.isRecordingAudio;
    },
    isInstagramDM() {
      return this.conversationType === 'instagram_direct_message';
    },
    allowedFileTypes() {
      if (this.isOnPrivateNote) {
        return getAllowedFileTypesByChannel();
      }

      let channelType = this.channelType || this.inbox?.channel_type;
      if (this.isAnInstagramChannel || this.isInstagramDM) {
        channelType = INBOX_TYPES.INSTAGRAM;
      }

      return getAllowedFileTypesByChannel({
        channelType,
        medium: this.inbox?.medium,
      });
    },
    enableDragAndDrop() {
      return !this.newConversationModalActive;
    },
    audioRecorderPlayStopIcon() {
      switch (this.recordingAudioState) {
        // playing paused recording stopped inactive destroyed
        case 'playing':
          return 'i-ph-pause';
        case 'paused':
          return 'i-ph-play';
        case 'stopped':
          return 'i-ph-play';
        default:
          return 'i-ph-stop';
      }
    },
    // COESA FORK: no per-message signature in the chat, so the toggle is hidden.
    showMessageSignatureButton() {
      return false;
    },
    sendWithSignature() {
      // channelType is sourced from inboxMixin
      return this.fetchSignatureFlagFromUISettings(this.channelType);
    },
    signatureToggleTooltip() {
      return this.sendWithSignature
        ? this.$t('CONVERSATION.FOOTER.DISABLE_SIGN_TOOLTIP')
        : this.$t('CONVERSATION.FOOTER.ENABLE_SIGN_TOOLTIP');
    },
    enableInsertArticleInReply() {
      return this.portalSlug;
    },
    isFetchingAppIntegrations() {
      return this.uiFlags.isFetching;
    },
    // Mirrors the parent's showAudioRecorderEditor, which used to lock the
    // mode tabs and the AI button of the top panel.
    isAudioRecorderOpen() {
      return this.showAudioRecorder && this.isRecordingAudio;
    },
    isMoreMenuOpen() {
      return this.showMoreMenu || this.showCopilotMenu;
    },
    // The tooltip would sit on top of the menu the button has just opened.
    moreMenuTooltip() {
      return this.isMoreMenuOpen
        ? ''
        : this.$t('CONVERSATION.REPLYBOX.MORE_OPTIONS');
    },
    // COESA: what is not used on every message sits one click away, like the
    // "+" of WhatsApp. Each entry keeps the condition its button had before.
    moreMenuItems() {
      const items = [];

      if (!this.isNote) {
        items.push({
          action: MORE_MENU_ACTIONS.PRIVATE_NOTE,
          icon: 'i-lucide-lock',
          label: this.$t('CONVERSATION.REPLYBOX.PRIVATE_NOTE'),
          disabled: this.isAudioRecorderOpen,
        });
      }

      if (!this.isEditorDisabled && !this.isOnPrivateNote) {
        items.push({
          action: MORE_MENU_ACTIONS.CANNED_RESPONSES,
          icon: 'i-lucide-message-square-quote',
          label: this.$t('CONVERSATION.QUICK_ACTIONS.CANNED_RESPONSES'),
        });
      }

      if (this.showMessageSignatureButton) {
        items.push({
          action: MORE_MENU_ACTIONS.SIGNATURE,
          icon: 'i-ph-signature',
          label: this.signatureToggleTooltip,
        });
      }

      // The expand button was only rendered next to the AI button, so it
      // keeps the same condition here.
      if (this.captainTasksEnabled) {
        items.push(
          {
            action: MORE_MENU_ACTIONS.COPILOT,
            icon: 'i-ph-sparkle-fill',
            label: this.$t('CONVERSATION.SIDEBAR.COPILOT'),
            disabled: this.isAudioRecorderOpen || this.isEditorDisabled,
          },
          {
            action: MORE_MENU_ACTIONS.EXPAND_EDITOR,
            icon: 'i-lucide-maximize-2',
            label: this.$t('CONVERSATION.REPLYBOX.EXPAND_EDITOR'),
          }
        );
      }

      return items;
    },
  },
  mounted() {
    ActiveStorage.start();
  },
  methods: {
    toggleMessageSignature() {
      this.setSignatureFlagForInbox(this.channelType, !this.sendWithSignature);
    },
    toggleInsertArticle() {
      this.$emit('toggleInsertArticle');
    },
    closeMoreMenus() {
      this.showMoreMenu = false;
      this.showCopilotMenu = false;
    },
    toggleMoreMenu() {
      const wasOpen = this.isMoreMenuOpen;
      this.closeMoreMenus();
      this.showMoreMenu = !wasOpen;
    },
    openCopilotMenu() {
      // Same entry as before, so the event keeps its entry point.
      useTrack(CAPTAIN_EVENTS.EDITOR_AI_MENU_OPENED, {
        conversationId: this.conversationId,
        entryPoint: 'top_panel',
      });
      this.showCopilotMenu = true;
    },
    onMoreMenuAction({ action }) {
      this.closeMoreMenus();

      const handlers = {
        [MORE_MENU_ACTIONS.PRIVATE_NOTE]: () =>
          this.$emit('setReplyMode', REPLY_EDITOR_MODES.NOTE),
        [MORE_MENU_ACTIONS.CANNED_RESPONSES]: () =>
          this.$emit('openCannedResponses'),
        [MORE_MENU_ACTIONS.SIGNATURE]: () => this.toggleMessageSignature(),
        [MORE_MENU_ACTIONS.COPILOT]: () => this.openCopilotMenu(),
        [MORE_MENU_ACTIONS.EXPAND_EDITOR]: () => this.$emit('toggleEditorSize'),
      };
      handlers[action]();
    },
    onCopilotAction(actionKey, data) {
      this.$emit('executeCopilotAction', actionKey, data || this.message);
      this.closeMoreMenus();
    },
  },
};
</script>

<template>
  <div class="flex justify-between px-3 py-2" :class="wrapClass">
    <div class="left-wrap">
      <div
        v-if="moreMenuItems.length"
        v-on-click-outside="closeMoreMenus"
        class="relative flex"
      >
        <NextButton
          v-tooltip.top-end="moreMenuTooltip"
          :aria-label="$t('CONVERSATION.REPLYBOX.MORE_OPTIONS')"
          :aria-expanded="isMoreMenuOpen"
          icon="i-lucide-plus"
          slate
          faded
          sm
          data-testid="reply-more-options"
          @click="toggleMoreMenu"
        />
        <DropdownMenu
          v-if="showMoreMenu"
          :menu-items="moreMenuItems"
          class="bottom-full mb-2 start-0 w-52 !rounded-2xl -outline-offset-1 !outline-n-weak"
          @action="onMoreMenuAction"
        />
        <CopilotMenuBar
          v-if="showCopilotMenu"
          :has-selection="false"
          :has-content="hasContent"
          :conversation-id="conversationId"
          class="bottom-full mb-2 start-0"
          @execute-copilot-action="onCopilotAction"
        />
      </div>
      <NextButton
        v-if="!isEditorDisabled"
        v-tooltip.top-end="$t('CONVERSATION.REPLYBOX.TIP_EMOJI_ICON')"
        :aria-label="$t('CONVERSATION.REPLYBOX.TIP_EMOJI_ICON')"
        icon="i-ph-smiley-sticker"
        slate
        faded
        sm
        @click="toggleEmojiPicker"
      />
      <FileUpload
        v-if="showAttachButton"
        ref="uploadRef"
        v-tooltip.top-end="$t('CONVERSATION.REPLYBOX.TIP_ATTACH_ICON')"
        input-id="conversationAttachment"
        :size="4096 * 4096"
        :accept="allowedFileTypes"
        :multiple="enableMultipleFileUpload"
        :drop="enableDragAndDrop"
        :drop-directory="false"
        :data="{
          direct_upload_url: '/rails/active_storage/direct_uploads',
          direct_upload: true,
        }"
        @input-file="onFileUpload"
      >
        <NextButton
          v-if="showAttachButton"
          v-tooltip.top-end="$t('CONVERSATION.REPLYBOX.TIP_ATTACH_ICON')"
          :aria-label="$t('CONVERSATION.REPLYBOX.TIP_ATTACH_ICON')"
          icon="i-ph-paperclip"
          slate
          faded
          sm
        />
      </FileUpload>
      <NextButton
        v-if="enableWhatsAppTemplates"
        v-tooltip.top-end="$t('CONVERSATION.FOOTER.WHATSAPP_TEMPLATES')"
        :aria-label="$t('CONVERSATION.FOOTER.WHATSAPP_TEMPLATES')"
        icon="i-ph-whatsapp-logo"
        slate
        faded
        sm
        @click="$emit('selectWhatsappTemplate')"
      />
      <RequestContactInfoButton
        v-if="!isOnPrivateNote"
        @request-template="$emit('requestContactInfoTemplate')"
      />
      <NextButton
        v-if="enableContentTemplates"
        v-tooltip.top-end="$t('CONVERSATION.FOOTER.CONTENT_TEMPLATES')"
        :aria-label="$t('CONVERSATION.FOOTER.CONTENT_TEMPLATES')"
        icon="i-ph-whatsapp-logo"
        slate
        faded
        sm
        @click="$emit('selectContentTemplate')"
      />
      <VideoCallButton
        v-if="
          (isAWebWidgetInbox || isAPIInbox) &&
          !isOnPrivateNote &&
          !isEditorDisabled
        "
        :conversation-id="conversationId"
      />
      <transition name="modal-fade">
        <div
          v-show="uploadRef && uploadRef.dropActive"
          class="flex fixed top-0 right-0 bottom-0 left-0 z-20 flex-col gap-2 justify-center items-center w-full h-full text-n-slate-12 bg-modal-backdrop-light dark:bg-modal-backdrop-dark"
        >
          <fluent-icon icon="cloud-backup" size="40" />
          <h4 class="text-2xl break-words text-n-slate-12">
            {{ $t('CONVERSATION.REPLYBOX.DRAG_DROP') }}
          </h4>
        </div>
      </transition>
      <NextButton
        v-if="enableInsertArticleInReply"
        v-tooltip.top-end="$t('HELP_CENTER.ARTICLE_SEARCH.OPEN_ARTICLE_SEARCH')"
        :aria-label="$t('HELP_CENTER.ARTICLE_SEARCH.OPEN_ARTICLE_SEARCH')"
        icon="i-ph-article-ny-times"
        slate
        faded
        sm
        @click="toggleInsertArticle"
      />
    </div>
    <div class="right-wrap flex items-center gap-2">
      <!-- COESA: microfone ao lado do Enviar, como no WhatsApp. -->
      <NextButton
        v-if="showAudioRecorderButton"
        v-tooltip.top-end="$t('CONVERSATION.REPLYBOX.TIP_AUDIORECORDER_ICON')"
        :aria-label="$t('CONVERSATION.REPLYBOX.TIP_AUDIORECORDER_ICON')"
        :icon="!isRecordingAudio ? 'i-ph-microphone' : 'i-ph-microphone-slash'"
        slate
        faded
        sm
        @click="toggleAudioRecorder"
      />
      <NextButton
        v-if="showAudioPlayStopButton"
        :icon="audioRecorderPlayStopIcon"
        slate
        faded
        sm
        :label="recordingAudioDurationText"
        @click="toggleAudioRecorderPlayPause"
      />
      <NextButton
        :label="sendButtonText"
        type="submit"
        sm
        :color="isNote ? 'amber' : 'blue'"
        :disabled="isSendDisabled"
        class="flex-shrink-0"
        @click="onSend"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.left-wrap {
  @apply items-center flex gap-2;
}

.right-wrap {
  @apply flex;
}

:deep(.file-uploads) {
  label {
    @apply cursor-pointer;
  }

  &:hover button {
    @apply enabled:bg-n-slate-9/20;
  }
}
</style>
