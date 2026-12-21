<script>
import { mapGetters } from 'vuex';
import ConversationHeader from './ConversationHeader.vue';
import DashboardAppFrame from '../DashboardApp/Frame.vue';
import EmptyState from './EmptyState/EmptyState.vue';
import MessagesView from './MessagesView.vue';
import ConversationSearchBar from './ConversationSearchBar.vue';
import NextButton from 'dashboard/components-next/button/Button.vue';
import { separarApps } from './coesaGuiaApp.mjs';

export default {
  components: {
    ConversationHeader,
    ConversationSearchBar,
    DashboardAppFrame,
    EmptyState,
    MessagesView,
    NextButton,
  },
  props: {
    inboxId: {
      type: [Number, String],
      default: '',
      required: false,
    },
    isInboxView: {
      type: Boolean,
      default: false,
    },
    isContactPanelOpen: {
      type: Boolean,
      default: true,
    },
    isOnExpandedLayout: {
      type: Boolean,
      default: true,
    },
  },
  data() {
    return { activeIndex: 0, showMessageSearch: false };
  },
  computed: {
    ...mapGetters({
      currentChat: 'getSelectedChat',
      dashboardApps: 'dashboardApps/getRecords',
      currentUserId: 'getCurrentUserID',
      currentRole: 'getCurrentRole',
    }),
    // COESA: o "Guia da conversa" vai para a linha do MessagesView, só para o responsável.
    appsSeparados() {
      return separarApps({
        apps: this.dashboardApps,
        chat: this.currentChat,
        currentUserId: this.currentUserId,
        currentRole: this.currentRole,
      });
    },
    guiaApp() {
      return this.appsSeparados.guia;
    },
    // Apps without inboxes chosen show everywhere; otherwise only in the chosen inboxes.
    inboxDashboardApps() {
      return this.appsSeparados.outros;
    },
    // COESA: the tab row is gone, so activeIndex (0 = messages, n = nth app) only moves through
    // the header's app buttons and the back bar. No app at that index means the messages show.
    activeDashboardApp() {
      return this.inboxDashboardApps[this.activeIndex - 1];
    },
    showContactPanel() {
      return this.isContactPanelOpen && this.currentChat.id;
    },
  },
  watch: {
    'currentChat.inbox_id': {
      immediate: true,
      handler() {
        if (this.currentChat.inbox_id && this.currentChat.id) {
          this.$store.dispatch('inboxAssignableAgents/fetch', {
            inboxIds: [this.currentChat.inbox_id],
            includeAIAssignees: true,
          });
        }
      },
    },
    'currentChat.id'() {
      this.fetchLabels();
      this.activeIndex = 0;
      this.showMessageSearch = false;
    },
  },
  mounted() {
    this.fetchLabels();
    this.$store.dispatch('dashboardApps/get');
  },
  methods: {
    fetchLabels() {
      if (!this.currentChat.id) {
        return;
      }
      this.$store.dispatch('conversationLabels/get', this.currentChat.id);
    },
    // COESA: chosen with the header's app buttons; an app that is no longer listed falls back to messages.
    openDashboardApp(appId) {
      const appIndex = this.inboxDashboardApps.findIndex(
        dashboardApp => dashboardApp.id === appId
      );
      this.activeIndex = appIndex + 1;
    },
    showMessages() {
      this.activeIndex = 0;
    },
  },
};
</script>

<template>
  <div
    class="conversation-details-wrap flex flex-col min-w-0 w-full bg-n-surface-1 md:bg-n-panel relative md:rounded-2xl md:outline md:outline-1 md:-outline-offset-1 md:outline-n-weak"
  >
    <ConversationHeader
      v-if="currentChat.id"
      :chat="currentChat"
      :show-back-button="isOnExpandedLayout && !isInboxView"
      :dashboard-apps="inboxDashboardApps"
      class="border-b border-b-n-weak !pt-2"
      @toggle-search="showMessageSearch = !showMessageSearch"
      @open-dashboard-app="openDashboardApp"
    />
    <ConversationSearchBar
      v-if="showMessageSearch && currentChat.id"
      :conversation-id="currentChat.id"
      @close="showMessageSearch = false"
    />
    <!-- COESA: replaces the Dashboard Apps tab row. One slim bar, only while an app is showing. -->
    <div
      v-if="activeDashboardApp && currentChat.id"
      class="flex items-center flex-none h-10 gap-2 px-2 border-b border-b-n-weak"
      data-testid="dashboard-app-bar"
    >
      <NextButton
        :label="$t('CONVERSATION.HEADER.BACK_TO_CONVERSATION')"
        icon="i-lucide-arrow-left"
        size="sm"
        variant="ghost"
        color="slate"
        class="flex-shrink-0"
        data-testid="dashboard-app-back"
        @click="showMessages"
      />
      <span class="min-w-0 text-sm font-medium truncate text-n-slate-12">
        {{ activeDashboardApp.title }}
      </span>
    </div>
    <div v-show="!activeDashboardApp" class="flex h-full min-h-0 m-0">
      <MessagesView
        v-if="currentChat.id"
        :inbox-id="inboxId"
        :is-inbox-view="isInboxView"
        :guia-app="guiaApp"
      />
      <EmptyState
        v-if="!currentChat.id && !isInboxView"
        :is-on-expanded-layout="isOnExpandedLayout"
      />
      <slot />
    </div>
    <DashboardAppFrame
      v-for="(dashboardApp, index) in inboxDashboardApps"
      v-show="activeIndex - 1 === index"
      :key="currentChat.id + '-' + dashboardApp.id"
      :is-visible="activeIndex - 1 === index"
      :config="dashboardApp.content"
      :position="index"
      :current-chat="currentChat"
    />
  </div>
</template>
