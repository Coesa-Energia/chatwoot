<script setup>
import { computed, watch, onMounted } from 'vue';
import { createReusableTemplate } from '@vueuse/core';
import {
  useMapGetter,
  useFunctionGetter,
  useStore,
} from 'dashboard/composables/store';
import { useAccount } from 'dashboard/composables/useAccount';
import { useUISettings } from 'dashboard/composables/useUISettings';
import { FEATURE_FLAGS } from 'dashboard/featureFlags';
import { useSellerMode } from 'dashboard/composables/useSellerMode';

import AccordionItem from 'dashboard/components/Accordion/AccordionItem.vue';
import ContactConversations from './ContactConversations.vue';
import ConversationAction from './ConversationAction.vue';
import ConversationParticipant from './ConversationParticipant.vue';
import ContactInfo from './contact/ContactInfo.vue';
import ContactNotes from './contact/ContactNotes.vue';
import ConversationInfo from './ConversationInfo.vue';
import CustomAttributes from './customAttributes/CustomAttributes.vue';
import SharedFiles from './SharedFiles.vue';
import MacrosList from './Macros/List.vue';
import ShopifyOrdersList from 'dashboard/components/widgets/conversation/ShopifyOrdersList.vue';
import SidebarActionsHeader from 'dashboard/components-next/SidebarActionsHeader.vue';
import LinearIssuesList from 'dashboard/components/widgets/conversation/linear/IssuesList.vue';
import LinearSetupCTA from 'dashboard/components/widgets/conversation/linear/LinearSetupCTA.vue';
import StripeCustomer from 'dashboard/components/widgets/conversation/StripeCustomer.vue';
import { NON_FILE_TYPES } from 'dashboard/components-next/message/constants';

const props = defineProps({
  conversationId: {
    type: [Number, String],
    required: true,
  },
  inboxId: {
    type: Number,
    default: undefined,
  },
});

const {
  uiSettings,
  updateUISettings,
  isContactSidebarItemOpen,
  conversationSidebarItemsOrder,
  toggleSidebarUIState,
  isOnExpandedLayout,
} = useUISettings();

// Seller mode keeps contact, actions, previous conversations, attributes, notes and files
// (participants, conversation info, macros and integrations are listed in docs/FUNCOES_ESCONDIDAS.md).
const { isSellerMode } = useSellerMode();

const isPreviousConversationsOpen = computed(
  () => uiSettings.value.is_previous_conv_open !== false
);

const togglePreviousConversations = () => {
  updateUISettings({
    is_previous_conv_open: !isPreviousConversationsOpen.value,
  });
};

const shopifyIntegration = useFunctionGetter(
  'integrations/getIntegration',
  'shopify'
);

const isShopifyFeatureEnabled = computed(
  () => shopifyIntegration.value.enabled
);

const { isCloudFeatureEnabled } = useAccount();

const isLinearFeatureEnabled = computed(() =>
  isCloudFeatureEnabled(FEATURE_FLAGS.LINEAR)
);

const linearIntegration = useFunctionGetter(
  'integrations/getIntegration',
  'linear'
);

const isLinearClientIdConfigured = computed(() => {
  return !!linearIntegration.value?.id;
});

const isLinearConnected = computed(
  () => linearIntegration.value?.enabled || false
);

const store = useStore();
const stripeIntegration = useFunctionGetter(
  'integrations/getIntegration',
  'stripe'
);
const currentChat = useMapGetter('getSelectedChat');
const conversationId = computed(() => props.conversationId);
const conversationMetadataGetter = useMapGetter(
  'conversationMetadata/getConversationMetadata'
);
const currentConversationMetaData = computed(() =>
  conversationMetadataGetter.value(conversationId.value)
);
const conversationAdditionalAttributes = computed(
  () => currentConversationMetaData.value.additional_attributes || {}
);

const channelType = computed(() => currentChat.value.meta?.channel);

const contactGetter = useMapGetter('contacts/getContact');
const contactId = computed(() => currentChat.value.meta?.sender?.id);
const contact = computed(() => contactGetter.value(contactId.value));
const contactAdditionalAttributes = computed(
  () => contact.value.additional_attributes || {}
);

const appliedContactFilter = useMapGetter('getAppliedContactFilter');

const isListScopedToContact = computed(
  () =>
    !isOnExpandedLayout.value &&
    appliedContactFilter.value?.id === contactId.value
);

const getContactDetails = () => {
  if (contactId.value) {
    store.dispatch('contacts/show', { id: contactId.value });
  }
};

watch(contactId, (newContactId, prevContactId) => {
  if (newContactId && newContactId !== prevContactId) {
    getContactDetails();
  }
});

const closeContactPanel = () => {
  updateUISettings({
    is_contact_sidebar_open: false,
    is_copilot_panel_open: false,
  });
};

// COESA: the sections sellers use stay in view and the rest waits under "Mais".
// Measured on Dec 3 2026 (Railway logs of 30 days and 200 seller conversations):
// labels changed in 22% of conversations, files in 28%, previous conversations
// in 1.5%; no contact note, no macro run, no contact attribute defined.
const PRIMARY_ITEMS = ['conversation_actions', 'shared_files'];

const isItemAvailable = computed(() => ({
  conversation_actions: true,
  previous_conversation: !!contact.value.id && !isListScopedToContact.value,
  shared_files: true,
  contact_notes: true,
  contact_attributes: true,
  macros: !isSellerMode.value,
  conversation_info: !isSellerMode.value,
  conversation_participants: !isSellerMode.value,
  linear_issues:
    !isSellerMode.value &&
    isLinearFeatureEnabled.value &&
    isLinearClientIdConfigured.value,
  shopify_orders: !isSellerMode.value && isShopifyFeatureEnabled.value,
  stripe_customer:
    !isSellerMode.value &&
    isCloudFeatureEnabled(FEATURE_FLAGS.STRIPE) &&
    !!stripeIntegration.value.enabled,
}));

const primaryItems = computed(() =>
  PRIMARY_ITEMS.filter(name => isItemAvailable.value[name])
);
const moreItems = computed(() =>
  conversationSidebarItemsOrder.value
    .map(item => item.name)
    .filter(
      name => !PRIMARY_ITEMS.includes(name) && isItemAvailable.value[name]
    )
);
const isMoreOpen = computed(() =>
  isContactSidebarItemOpen('is_contact_more_open')
);

const attachments = useMapGetter('getSelectedChatAttachments');
const attachmentsCount = computed(
  () =>
    attachments.value.filter(
      a => a.data_url && !NON_FILE_TYPES.includes(a.file_type)
    ).length
);

const [DefineSection, ReuseSection] = createReusableTemplate();

onMounted(() => {
  // "Ações da conversa" always starts open when the panel opens; the seller can still close it.
  if (!isContactSidebarItemOpen('is_conv_actions_open')) {
    updateUISettings({ is_conv_actions_open: true });
  }
  getContactDetails();
  store.dispatch('attributes/get', 0);
  store.dispatch('integrations/get');
});
</script>

<template>
  <div class="w-full">
    <DefineSection v-slot="{ name }">
      <AccordionItem
        v-if="name === 'conversation_actions'"
        :title="$t('CONVERSATION_SIDEBAR.ACCORDION.CONVERSATION_ACTIONS')"
        :is-open="isContactSidebarItemOpen('is_conv_actions_open')"
        @toggle="value => toggleSidebarUIState('is_conv_actions_open', value)"
      >
        <ConversationAction
          :conversation-id="conversationId"
          :inbox-id="inboxId"
        />
      </AccordionItem>
      <AccordionItem
        v-else-if="name === 'conversation_participants'"
        :title="$t('CONVERSATION_PARTICIPANTS.SIDEBAR_TITLE')"
        :is-open="isContactSidebarItemOpen('is_conv_participants_open')"
        @toggle="
          value => toggleSidebarUIState('is_conv_participants_open', value)
        "
      >
        <ConversationParticipant
          :conversation-id="conversationId"
          :inbox-id="inboxId"
        />
      </AccordionItem>
      <AccordionItem
        v-else-if="name === 'conversation_info'"
        :title="$t('CONVERSATION_SIDEBAR.ACCORDION.CONVERSATION_INFO')"
        :is-open="isContactSidebarItemOpen('is_conv_details_open')"
        compact
        @toggle="value => toggleSidebarUIState('is_conv_details_open', value)"
      >
        <ConversationInfo
          :conversation-attributes="conversationAdditionalAttributes"
          :contact-attributes="contactAdditionalAttributes"
        />
      </AccordionItem>
      <AccordionItem
        v-else-if="name === 'contact_attributes'"
        :title="$t('CONVERSATION_SIDEBAR.ACCORDION.CONTACT_ATTRIBUTES')"
        :is-open="isContactSidebarItemOpen('is_contact_attributes_open')"
        compact
        @toggle="
          value => toggleSidebarUIState('is_contact_attributes_open', value)
        "
      >
        <CustomAttributes
          attribute-type="contact_attribute"
          attribute-from="conversation_contact_panel"
          :contact-id="contact.id"
        />
      </AccordionItem>
      <AccordionItem
        v-else-if="name === 'previous_conversation'"
        :title="$t('CONVERSATION_SIDEBAR.ACCORDION.PREVIOUS_CONVERSATION')"
        :is-open="isPreviousConversationsOpen"
        compact
        @toggle="togglePreviousConversations"
      >
        <ContactConversations
          :contact-id="contact.id"
          :conversation-id="conversationId"
        />
      </AccordionItem>
      <woot-feature-toggle v-else-if="name === 'macros'" feature-key="macros">
        <AccordionItem
          :title="$t('CONVERSATION_SIDEBAR.ACCORDION.MACROS')"
          :is-open="isContactSidebarItemOpen('is_macro_open')"
          compact
          @toggle="value => toggleSidebarUIState('is_macro_open', value)"
        >
          <MacrosList :conversation-id="conversationId" />
        </AccordionItem>
      </woot-feature-toggle>
      <AccordionItem
        v-else-if="name === 'linear_issues'"
        :title="$t('CONVERSATION_SIDEBAR.ACCORDION.LINEAR_ISSUES')"
        :is-open="isContactSidebarItemOpen('is_linear_issues_open')"
        compact
        @toggle="value => toggleSidebarUIState('is_linear_issues_open', value)"
      >
        <LinearSetupCTA v-if="!isLinearConnected" />
        <LinearIssuesList v-else :conversation-id="conversationId" />
      </AccordionItem>
      <AccordionItem
        v-else-if="name === 'shopify_orders'"
        :title="$t('CONVERSATION_SIDEBAR.ACCORDION.SHOPIFY_ORDERS')"
        :is-open="isContactSidebarItemOpen('is_shopify_orders_open')"
        compact
        @toggle="value => toggleSidebarUIState('is_shopify_orders_open', value)"
      >
        <ShopifyOrdersList :contact-id="contactId" />
      </AccordionItem>
      <AccordionItem
        v-else-if="name === 'stripe_customer'"
        :title="$t('STRIPE_INTEGRATION.TITLE')"
        :is-open="isContactSidebarItemOpen('is_stripe_customer_open')"
        compact
        @toggle="
          value => toggleSidebarUIState('is_stripe_customer_open', value)
        "
      >
        <StripeCustomer
          v-if="isContactSidebarItemOpen('is_stripe_customer_open')"
          :conversation-id="conversationId"
          :contact-email="contact.email"
        />
      </AccordionItem>
      <AccordionItem
        v-else-if="name === 'contact_notes'"
        :title="$t('CONVERSATION_SIDEBAR.ACCORDION.CONTACT_NOTES')"
        :is-open="isContactSidebarItemOpen('is_contact_notes_open')"
        compact
        @toggle="value => toggleSidebarUIState('is_contact_notes_open', value)"
      >
        <ContactNotes :contact-id="contactId" />
      </AccordionItem>
      <AccordionItem
        v-else-if="name === 'shared_files'"
        :title="$t('CONVERSATION_SIDEBAR.ACCORDION.SHARED_FILES')"
        :is-open="isContactSidebarItemOpen('is_shared_files_open')"
        compact
        @toggle="value => toggleSidebarUIState('is_shared_files_open', value)"
      >
        <template v-if="attachmentsCount" #button>
          <span
            class="text-xs tabular-nums text-n-slate-11"
            data-testid="shared-files-count"
          >
            {{ attachmentsCount }}
          </span>
        </template>
        <SharedFiles />
      </AccordionItem>
    </DefineSection>

    <SidebarActionsHeader
      :title="$t('CONVERSATION.SIDEBAR.CONTACT')"
      @close="closeContactPanel"
    />
    <ContactInfo :contact="contact" :channel-type="channelType" />
    <div class="flex flex-col gap-3 px-2 pb-8 list-group">
      <ReuseSection v-for="name in primaryItems" :key="name" :name="name" />
      <template v-if="moreItems.length">
        <button
          type="button"
          class="flex items-center justify-between w-full h-10 gap-2 px-4 text-sm rounded-xl select-none text-n-slate-11 outline outline-1 outline-n-strong transition-colors hover:bg-n-alpha-2 hover:text-n-slate-12 focus-visible:outline-2 focus-visible:outline-n-brand"
          :aria-expanded="isMoreOpen"
          data-testid="contact-panel-more"
          @click="toggleSidebarUIState('is_contact_more_open')"
        >
          <span class="flex items-center gap-2 font-medium">
            <span class="i-lucide-ellipsis size-4" />
            {{ $t('CONVERSATION_SIDEBAR.ACCORDION.MORE') }}
          </span>
          <span
            class="i-lucide-chevron-down size-4 transition-transform duration-150 motion-reduce:transition-none"
            :class="{ 'rotate-180': isMoreOpen }"
          />
        </button>
        <template v-if="isMoreOpen">
          <ReuseSection v-for="name in moreItems" :key="name" :name="name" />
        </template>
      </template>
    </div>
  </div>
</template>

<style lang="scss" scoped>
:deep(.contact--profile) {
  @apply pb-3 border-b border-solid border-n-weak;
}
</style>
