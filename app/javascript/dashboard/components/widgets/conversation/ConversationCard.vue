<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useNow } from '@vueuse/core';
import { differenceInCalendarDays, fromUnixTime } from 'date-fns';
import { getLastMessage } from 'dashboard/helper/conversationHelper';
import { useExactTimestamp } from 'shared/composables/useExactTimestamp';
import { useLocale } from 'shared/composables/useLocale';
import Avatar from 'next/avatar/Avatar.vue';
import Icon from 'dashboard/components-next/icon/Icon.vue';
import MessagePreview from './MessagePreview.vue';
import InboxName from '../InboxName.vue';
import CardLabels from './conversationCardComponents/CardLabels.vue';
import CardPriorityIcon from 'dashboard/components-next/Conversation/ConversationCard/CardPriorityIcon.vue';
import UnreadBadge from 'dashboard/components-next/Conversation/ConversationCard/UnreadBadge.vue';
import SLACardLabel from './components/SLACardLabel.vue';
import VoiceCallStatus from './VoiceCallStatus.vue';
import Checkbox from 'dashboard/components-next/checkbox/Checkbox.vue';
import { useSellerMode } from 'dashboard/composables/useSellerMode';

const props = defineProps({
  chat: { type: Object, required: true },
  currentContact: { type: Object, required: true },
  assignee: { type: Object, default: () => ({}) },
  inbox: { type: Object, default: () => ({}) },
  selected: { type: Boolean, default: false },
  isActiveChat: { type: Boolean, default: false },
  showAssignee: { type: Boolean, default: false },
  showInboxName: { type: Boolean, default: false },
  hideThumbnail: { type: Boolean, default: false },
  compact: { type: Boolean, default: false },
});

const emit = defineEmits([
  'click',
  'contextmenu',
  'selectConversation',
  'deSelectConversation',
]);

const hovered = ref(false);
const { isSellerMode } = useSellerMode();
const showPriority = computed(
  () => !!props.chat.priority && !isSellerMode.value
);

const unreadCount = computed(() => props.chat.unread_count);
const hasUnread = computed(() => unreadCount.value > 0);

const { t } = useI18n();
const { resolvedLocale } = useLocale();
const exactTimestamp = useExactTimestamp();
const now = useNow({ interval: 60000 });

// Like the WhatsApp list: time today, "Yesterday", weekday this week, then the date.
const lastActivityLabel = computed(() => {
  const date = fromUnixTime(props.chat.timestamp);
  const intlLocale = resolvedLocale.value;
  const days = differenceInCalendarDays(now.value, date);
  if (days < 1) {
    return date.toLocaleTimeString(intlLocale, {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  if (days === 1) return t('CHAT_LIST.CHAT_TIME_STAMP.YESTERDAY');
  if (days < 7) {
    return date.toLocaleDateString(intlLocale, { weekday: 'short' });
  }
  return date.toLocaleDateString(intlLocale, {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  });
});

const timestampTooltip = computed(
  () =>
    `${t('CHAT_LIST.CHAT_TIME_STAMP.CREATED.OLDEST')} ${exactTimestamp(props.chat.created_at)}\n${t('CHAT_LIST.CHAT_TIME_STAMP.LAST_ACTIVITY.NOT_ACTIVE')} ${exactTimestamp(props.chat.timestamp)}`
);
const lastMessageInChat = computed(() => getLastMessage(props.chat));
// COESA: a private note (agent, bot or automation) also leaves the conversation unread; when the
// newest message is one, the row is amber (the note colour) so it is told apart from a customer message.
const hasUnreadNote = computed(
  () => hasUnread.value && !!lastMessageInChat.value?.private
);

const voiceCallData = computed(() => {
  const last = lastMessageInChat.value;
  if (last?.content_type !== 'voice_call' || !last.call) {
    return { status: null, direction: null };
  }
  return {
    status: last.call.status,
    direction: last.call.direction === 'outgoing' ? 'outbound' : 'inbound',
  };
});

// COESA: the chat list row has two lines only (name + time, preview + labels + unread), like WhatsApp;
// the open conversation header shows the inbox and the assignee. The contact panel list (compact)
// keeps this line because there the inbox is what tells one row from another.
const showMetaSection = computed(() => {
  return (
    props.compact &&
    (props.showInboxName || (props.showAssignee && props.assignee.name))
  );
});

const isAIAssignee = computed(() =>
  ['AgentBot', 'Captain::Assistant'].includes(props.chat?.meta?.assignee_type)
);

// COESA: the seller the conversation is assigned to, by first name, as a tag on the second line.
const assigneeFirstName = computed(
  () => (props.assignee?.name || '').trim().split(/\s+/)[0] || ''
);
const showRowAssignee = computed(
  () => !props.compact && !!assigneeFirstName.value
);

const hasSlaPolicyId = computed(
  () =>
    props.chat?.applied_sla?.id &&
    !props.currentContact?.blocked &&
    !isSellerMode.value
);

const showLabelsSection = computed(() => {
  return props.chat.labels?.length > 0 || hasSlaPolicyId.value;
});

const messagePreviewClass = computed(() => {
  if (hasUnreadNote.value) return 'font-medium text-n-amber-11';
  return hasUnread.value ? 'font-medium text-n-slate-12' : 'text-n-slate-11';
});

const onThumbnailHover = () => {
  hovered.value = !props.hideThumbnail;
};

const onThumbnailLeave = () => {
  hovered.value = false;
};

const onSelectConversation = checked => {
  if (checked) {
    emit('selectConversation', props.chat.id, props.inbox.id);
  } else {
    emit('deSelectConversation', props.chat.id, props.inbox.id);
  }
};

const selectedModel = computed({
  get: () => props.selected,
  set: value => onSelectConversation(value),
});

watch(
  () => props.chat.id,
  () => {
    hovered.value = false;
  }
);
</script>

<template>
  <div
    tabindex="0"
    class="relative flex items-center flex-grow-0 flex-shrink-0 w-auto max-w-full py-0 cursor-pointer conversation border-b border-n-slate-3 hover:border-n-surface-1 group hover:z-[1] before:content-[none] before:absolute before:-top-px before:inset-x-0 before:h-px before:bg-n-surface-1 before:pointer-events-none hover:before:content-[''] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-n-brand"
    :class="{
      'active animate-card-select rounded-xl bg-n-alpha-2 !border-transparent':
        isActiveChat,
      'selected bg-n-slate-2 !border-n-surface-1': selected,
      'px-0 min-h-16': compact,
      // COESA: the chat list row is a little taller than the stock 4rem
      'min-h-[4.3125rem]': !compact,
      'px-3': !compact && !isActiveChat,
      // COESA: the hover highlight looks like the open conversation's (rounded, off the panel
      // edges) instead of a full-width block; drawn behind the content by ::after
      // (Tailwind gives every after: utility content: '').
      'after:absolute after:inset-y-0 after:inset-x-1.5 after:rounded-xl after:-z-[1] after:pointer-events-none after:transition-colors hover:after:bg-n-alpha-2':
        !isActiveChat,
      // COESA: the highlight of the open conversation does not touch the panel edges
      'mx-1.5 px-1.5': !compact && isActiveChat,
    }"
    @click="$emit('click', $event)"
    @keydown.enter.self="$emit('click', $event)"
    @contextmenu="$emit('contextmenu', $event)"
  >
    <div
      class="relative flex-shrink-0"
      @mouseenter="onThumbnailHover"
      @mouseleave="onThumbnailLeave"
    >
      <Avatar
        v-if="!hideThumbnail"
        :name="currentContact.name"
        :src="currentContact.thumbnail"
        :size="compact ? 36 : 40"
        :status="currentContact.availability_status"
        hide-offline-status
      >
        <template #overlay="{ size }">
          <label
            v-if="hovered || selected"
            class="flex items-center justify-center rounded-full cursor-pointer absolute inset-0 z-10 backdrop-blur-[2px]"
            :style="{ width: `${size}px`, height: `${size}px` }"
            @click.stop
          >
            <Checkbox v-model="selectedModel" />
          </label>
        </template>
      </Avatar>
    </div>
    <div
      class="flex-1 min-w-0 py-2 ps-2.5 border-line"
      :class="{ 'pe-3': compact }"
    >
      <div v-if="showMetaSection" class="flex items-center min-w-0 gap-2">
        <InboxName v-if="showInboxName" :inbox="inbox" class="flex-1 min-w-0" />
        <span
          v-if="showAssignee && assignee.name"
          class="text-n-slate-11 text-xs font-medium leading-3 py-0.5 px-0 inline-flex items-center gap-px truncate"
        >
          <Icon
            :icon="isAIAssignee ? 'i-lucide-bot' : 'i-lucide-user-round'"
            class="size-3 text-n-slate-11 flex-shrink-0"
          />
          <span class="truncate">{{ assignee.name }}</span>
        </span>
      </div>
      <!-- Line 1: who and when -->
      <div class="flex items-center min-w-0 gap-2">
        <h4
          class="conversation--user text-sm leading-5 my-0 capitalize truncate flex-1 min-w-0 text-n-slate-12"
          :class="hasUnread ? 'font-semibold' : 'font-medium'"
        >
          {{ currentContact.name }}
        </h4>
        <span class="flex items-center flex-shrink-0 gap-1 leading-4">
          <CardPriorityIcon
            v-if="showPriority"
            :priority="chat.priority"
            class="flex-shrink-0 !size-3.5"
          />
          <Icon
            v-if="chat.pinned_at"
            icon="i-lucide-pin"
            class="flex-shrink-0 size-3 text-n-slate-11"
          />
          <span
            v-tooltip.top="{
              content: timestampTooltip,
              popperClass: 'whitespace-pre-line',
              delay: { show: 1000, hide: 0 },
            }"
            class="text-xs tabular-nums"
            :class="
              hasUnreadNote
                ? 'text-n-amber-11 font-medium'
                : hasUnread
                  ? 'text-n-slate-12 font-medium'
                  : 'text-n-slate-11'
            "
            data-testid="card-timestamp"
          >
            {{ lastActivityLabel }}
          </span>
        </span>
      </div>
      <!-- Line 2: last message, then SLA, label dots and the unread badge -->
      <div class="flex items-center min-w-0 gap-2">
        <VoiceCallStatus
          v-if="voiceCallData.status"
          key="voice-status-row"
          :status="voiceCallData.status"
          :direction="voiceCallData.direction"
          :message-preview-class="messagePreviewClass"
          class="!mx-0"
        />
        <MessagePreview
          v-else-if="lastMessageInChat"
          key="message-preview"
          :message="lastMessageInChat"
          class="my-0 leading-6 h-6 flex-1 min-w-0 text-sm"
          :class="messagePreviewClass"
        />
        <p
          v-else
          key="no-messages"
          class="text-n-slate-11 text-sm my-0 leading-6 h-6 flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap"
          :class="messagePreviewClass"
        >
          <fluent-icon
            size="16"
            class="-mt-0.5 align-middle inline-block text-n-slate-10"
            icon="info"
          />
          <span class="mx-0.5">
            {{ $t(`CHAT_LIST.NO_MESSAGES`) }}
          </span>
        </p>
        <span
          v-if="showRowAssignee"
          v-tooltip.top="assignee.name"
          class="inline-flex items-center gap-1 h-5 px-1.5 text-xs rounded-md shrink-0 max-w-[6.5rem] bg-n-alpha-2 text-n-slate-11"
          data-testid="card-assignee"
        >
          <Icon
            :icon="isAIAssignee ? 'i-lucide-bot' : 'i-lucide-user-round'"
            class="size-3 shrink-0"
          />
          <span class="truncate">{{ assigneeFirstName }}</span>
        </span>
        <CardLabels
          v-if="showLabelsSection"
          :conversation-labels="chat.labels"
          dots
        >
          <template v-if="hasSlaPolicyId" #before>
            <SLACardLabel :chat="chat" />
          </template>
        </CardLabels>
        <UnreadBadge
          v-if="hasUnread"
          :count="unreadCount"
          :note="hasUnreadNote"
        />
      </div>
    </div>
  </div>
</template>
