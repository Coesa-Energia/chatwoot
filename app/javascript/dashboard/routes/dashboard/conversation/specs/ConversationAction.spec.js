import { ref } from 'vue';
import { mount } from '@vue/test-utils';
import ConversationAction from '../ConversationAction.vue';
import MultiselectDropdown from 'shared/components/ui/MultiselectDropdown.vue';
import ConversationLabels from '../labels/LabelBox.vue';

const isSellerMode = ref(false);
const currentChat = ref({});

vi.mock('dashboard/composables', () => ({
  useAlert: vi.fn(),
  useTrack: vi.fn(),
}));

vi.mock('dashboard/composables/store', () => ({
  useStore: () => ({
    dispatch: vi.fn(() => Promise.resolve()),
    getters: { 'inboxes/getInbox': () => ({}) },
  }),
  useMapGetter: key =>
    ({
      getSelectedChat: currentChat,
      getCurrentUser: ref({ id: 1, accounts: [] }),
      'accounts/isRTL': ref(false),
      getCurrentAccountId: ref(1),
      'teams/getTeams': ref([]),
    })[key],
}));

vi.mock('dashboard/composables/useAgentsList', () => ({
  useAgentsList: () => ({ agentsList: ref([]) }),
}));

vi.mock('dashboard/composables/useConversationLabels', () => ({
  useConversationLabels: () => ({
    accountLabels: ref([]),
    savedLabels: ref([]),
    onUpdateLabels: vi.fn(),
  }),
}));

vi.mock('dashboard/composables/useConversationSuggestions', () => ({
  useConversationSuggestions: () => ({
    isEnabled: ref(false),
    isActive: ref(false),
    isLoading: ref(false),
    suggestions: ref(null),
    toggleSuggestions: vi.fn(),
    dismiss: vi.fn(),
  }),
}));

vi.mock('dashboard/composables/useSellerMode', () => ({
  useSellerMode: () => ({ isSellerMode }),
}));

const mountComponent = () =>
  mount(ConversationAction, {
    props: { conversationId: 7 },
    global: {
      stubs: {
        MultiselectDropdown: true,
        ConversationLabels: true,
        SuggestButton: true,
        Icon: true,
      },
    },
  });

describe('ConversationAction', () => {
  const toggle = wrapper => wrapper.find('[data-testid="assignment-toggle"]');
  const selfAssign = wrapper =>
    wrapper.find('button[label="CONVERSATION_SIDEBAR.SELF_ASSIGN"]');

  beforeEach(() => {
    isSellerMode.value = false;
    currentChat.value = {
      id: 7,
      priority: null,
      meta: {
        assignee: { id: 2, name: 'Maria' },
        team: { id: 3, name: 'Vendas' },
      },
    };
  });

  it('shows the labels first and keeps assignee, team and priority collapsed', () => {
    const wrapper = mountComponent();
    const html = wrapper.html();

    expect(wrapper.findComponent(ConversationLabels).exists()).toBe(true);
    expect(html.indexOf('CONVERSATION_LABELS')).toBeLessThan(
      html.indexOf('assignment-toggle')
    );
    expect(toggle(wrapper).attributes('aria-expanded')).toBe('false');
    expect(toggle(wrapper).text()).toBe('Maria · Vendas');
    expect(wrapper.findAllComponents(MultiselectDropdown)).toHaveLength(0);
    expect(selfAssign(wrapper).exists()).toBe(false);
  });

  it('opens assignee, team and priority, with self assign inside', async () => {
    const wrapper = mountComponent();
    await toggle(wrapper).trigger('click');

    expect(toggle(wrapper).attributes('aria-expanded')).toBe('true');
    expect(wrapper.findAllComponents(MultiselectDropdown)).toHaveLength(3);
    expect(selfAssign(wrapper).exists()).toBe(true);
  });

  it('says so when nobody is assigned', () => {
    currentChat.value = { id: 7, priority: null, meta: {} };

    expect(toggle(mountComponent()).text()).toBe('CONTACT_PANEL.NO_ASSIGNEE');
  });

  it('keeps team and priority out of seller mode', async () => {
    isSellerMode.value = true;
    const wrapper = mountComponent();

    expect(toggle(wrapper).text()).toBe('Maria');

    await toggle(wrapper).trigger('click');
    expect(wrapper.findAllComponents(MultiselectDropdown)).toHaveLength(1);
  });
});
