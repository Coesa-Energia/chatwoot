import { ref } from 'vue';
import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import ConversationHeader from '../ConversationHeader.vue';

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: {}, name: 'inbox_conversation' }),
}));

vi.mock('dashboard/composables/useInbox', () => ({
  useInbox: () => ({
    isAWebWidgetInbox: ref(false),
    isAnEmailChannel: ref(false),
  }),
}));

vi.mock('dashboard/composables/useUISettings', () => ({
  useUISettings: () => ({ uiSettings: ref({}), updateUISettings: vi.fn() }),
}));

vi.mock('dashboard/composables/useSellerMode', () => ({
  useSellerMode: () => ({ isSellerMode: ref(true) }),
}));

// The real children pull in the router, the labels and the call stack. This spec only covers
// what the header shows and what it passes along.
vi.mock('../../BackButton.vue', () => ({
  default: { name: 'BackButton', template: '<div />' },
}));
vi.mock('../ConversationQuickActions.vue', () => ({
  default: { name: 'ConversationQuickActions', template: '<div data-quick />' },
}));
vi.mock('../ConversationCallButton.vue', () => ({
  default: { name: 'ConversationCallButton', template: '<div data-call />' },
}));
vi.mock('../MoreActions.vue', () => ({
  default: {
    name: 'MoreActions',
    props: { dashboardApps: { type: Array, default: () => [] } },
    emits: ['toggleSearch', 'openDashboardApp'],
    template: '<div data-more />',
  },
}));

const dashboardApps = [{ id: 9, title: 'Formulário Cadastro' }];
const chat = {
  id: 1,
  inbox_id: 3,
  status: 'open',
  meta: { sender: { id: 5 } },
};

const mountHeader = () => {
  const store = createStore({
    getters: {
      getSelectedChat: () => chat,
      getCurrentAccountId: () => 1,
      'contacts/getContact': () => () => ({ id: 5, name: 'Maria' }),
      'inboxes/getInbox': () => () => ({ id: 3 }),
      'inboxes/getInboxes': () => [{ id: 3 }],
    },
  });

  return mount(ConversationHeader, {
    props: { chat, dashboardApps },
    global: {
      plugins: [store],
      stubs: {
        Avatar: true,
        InboxName: true,
        SLACardLabel: true,
        FluentIcon: true,
      },
    },
  });
};

const moreActions = wrapper => wrapper.findComponent({ name: 'MoreActions' });

// COESA: WhatsApp-like header. Search and the Dashboard Apps moved into the "⋮" menu.
describe('ConversationHeader', () => {
  it('keeps the contact, the quick actions, the call button and the menu', () => {
    const wrapper = mountHeader();

    expect(wrapper.find('[data-testid="contact-panel-toggle"]').text()).toBe(
      'Maria'
    );
    expect(wrapper.find('[data-quick]').exists()).toBe(true);
    expect(wrapper.find('[data-call]').exists()).toBe(true);
    expect(wrapper.find('[data-more]').exists()).toBe(true);
  });

  it('has no search button of its own', () => {
    const wrapper = mountHeader();

    expect(
      wrapper.find('[data-testid="conversation-search-toggle"]').exists()
    ).toBe(false);
  });

  it('hands the apps to the menu and passes its choices up', () => {
    const wrapper = mountHeader();

    expect(moreActions(wrapper).props('dashboardApps')).toEqual(dashboardApps);

    moreActions(wrapper).vm.$emit('toggleSearch');
    moreActions(wrapper).vm.$emit('openDashboardApp', 9);

    expect(wrapper.emitted('toggleSearch')).toHaveLength(1);
    expect(wrapper.emitted('openDashboardApp')).toEqual([[9]]);
  });
});
