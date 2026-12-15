import { shallowMount } from '@vue/test-utils';
import ConversationCard from '../ConversationCard.vue';

vi.mock('dashboard/composables/useSellerMode', async () => {
  const { ref } = await import('vue');
  return { useSellerMode: () => ({ isSellerMode: ref(false) }) };
});

const defaultChat = {
  id: 1,
  labels: [],
  messages: [],
  priority: null,
  unread_count: 0,
  timestamp: 1700000000,
  created_at: 1700000000,
};

const mountComponent = (chat, currentContact = {}, props = {}) =>
  shallowMount(ConversationCard, {
    props: {
      chat: { ...defaultChat, ...chat },
      currentContact: {
        name: 'Jane Doe',
        thumbnail: '',
        availability_status: 'offline',
        ...currentContact,
      },
      inbox: { id: 1 },
      ...props,
    },
    global: {
      stubs: {
        'fluent-icon': true,
      },
    },
  });

describe('ConversationCard', () => {
  it('does not reserve the labels row when only a persisted SLA policy id is present', () => {
    const wrapper = mountComponent({ sla_policy_id: 1, applied_sla: null });

    expect(wrapper.findComponent({ name: 'CardLabels' }).exists()).toBe(false);
  });

  it('shows the labels row when an active applied SLA is present', () => {
    const wrapper = mountComponent({
      sla_policy_id: 1,
      applied_sla: { id: 1 },
    });

    expect(wrapper.findComponent({ name: 'CardLabels' }).exists()).toBe(true);
  });

  it('does not reserve the labels row when the contact is blocked', () => {
    const wrapper = mountComponent(
      {
        sla_policy_id: 1,
        applied_sla: { id: 1 },
      },
      { blocked: true }
    );

    expect(wrapper.findComponent({ name: 'CardLabels' }).exists()).toBe(false);
  });

  describe('last activity time', () => {
    const at = iso => Math.floor(new Date(iso).getTime() / 1000);
    const timestampText = chat =>
      mountComponent(chat).find('[data-testid="card-timestamp"]').text();

    beforeEach(() => {
      vi.useFakeTimers({ now: new Date('2026-10-21T15:00:00Z') });
    });
    afterEach(() => vi.useRealTimers());

    it('shows the time for today, "yesterday", and a short date for older ones', () => {
      expect(
        timestampText({ timestamp: at('2026-10-21T12:34:00Z') })
      ).toContain('12:34');
      expect(timestampText({ timestamp: at('2026-10-20T10:00:00Z') })).toBe(
        'CHAT_LIST.CHAT_TIME_STAMP.YESTERDAY'
      );
      expect(timestampText({ timestamp: at('2026-09-01T10:00:00Z') })).toBe(
        '09/01/26'
      );
    });
  });

  // COESA: only the contact panel list (compact) keeps the inbox/assignee line.
  it('uses the bot icon for a Captain assignee', () => {
    const wrapper = mountComponent(
      { meta: { assignee_type: 'Captain::Assistant' } },
      {},
      { compact: true, showAssignee: true, assignee: { name: 'Captain' } }
    );

    expect(wrapper.findComponent({ name: 'Icon' }).props('icon')).toBe(
      'i-lucide-bot'
    );
  });

  describe('two-line chat list row', () => {
    it('leaves the inbox out and shows the seller by first name', () => {
      const wrapper = mountComponent(
        {},
        {},
        {
          showInboxName: true,
          showAssignee: true,
          assignee: { name: 'Maria Souza' },
        }
      );

      expect(wrapper.findComponent({ name: 'InboxName' }).exists()).toBe(false);
      expect(wrapper.get('[data-testid="card-assignee"]').text()).toBe('Maria');
    });

    it('shows no seller tag when the conversation is unassigned', () => {
      const wrapper = mountComponent();

      expect(wrapper.find('[data-testid="card-assignee"]').exists()).toBe(
        false
      );
    });

    it('shows the labels as dots and keeps the unread badge and the priority', () => {
      const wrapper = mountComponent({
        labels: ['lead'],
        unread_count: 2,
        priority: 'urgent',
      });

      expect(wrapper.findComponent({ name: 'CardLabels' }).props('dots')).toBe(
        true
      );
      expect(
        wrapper.findComponent({ name: 'UnreadBadge' }).props('count')
      ).toBe(2);
      expect(
        wrapper.findComponent({ name: 'CardPriorityIcon' }).props('priority')
      ).toBe('urgent');
    });

    it('turns the row amber when the unread message is a private note', () => {
      const note = {
        id: 9,
        content: 'Qual PIX?',
        private: true,
        message_type: 1,
        created_at: 1700000000,
      };
      const wrapper = mountComponent({ unread_count: 1, messages: [note] });

      expect(wrapper.findComponent({ name: 'UnreadBadge' }).props('note')).toBe(
        true
      );
      expect(
        wrapper.find('[data-testid="card-timestamp"]').classes()
      ).toContain('text-n-amber-11');
    });

    it('keeps the brand badge for an unread customer message', () => {
      const incoming = {
        id: 9,
        content: 'Oi',
        private: false,
        message_type: 0,
        created_at: 1700000000,
      };
      const wrapper = mountComponent({ unread_count: 1, messages: [incoming] });

      expect(wrapper.findComponent({ name: 'UnreadBadge' }).props('note')).toBe(
        false
      );
    });

    it('uses a 40px avatar', () => {
      const wrapper = mountComponent();

      expect(wrapper.findComponent({ name: 'Avatar' }).props('size')).toBe(40);
    });
  });
});
