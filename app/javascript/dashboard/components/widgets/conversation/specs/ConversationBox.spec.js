import { flushPromises, mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import ConversationBox from '../ConversationBox.vue';

// The real children pull in the reply box, the router and the call stack. This spec only
// covers which of them the box shows.
vi.mock('../ConversationHeader.vue', () => ({
  default: {
    name: 'ConversationHeader',
    props: { dashboardApps: { type: Array, default: () => [] } },
    emits: ['toggleSearch', 'openDashboardApp'],
    template: '<div data-header />',
  },
}));
vi.mock('../MessagesView.vue', () => ({
  default: { name: 'MessagesView', template: '<div data-messages />' },
}));
vi.mock('../ConversationSearchBar.vue', () => ({
  default: { name: 'ConversationSearchBar', template: '<div data-search />' },
}));
vi.mock('../EmptyState/EmptyState.vue', () => ({
  default: { name: 'EmptyState', template: '<div />' },
}));
vi.mock('../../DashboardApp/Frame.vue', () => ({
  default: {
    name: 'DashboardAppFrame',
    props: ['isVisible', 'config', 'position', 'currentChat'],
    template: '<div data-frame />',
  },
}));

const DASHBOARD_APPS = [
  { id: 7, title: 'Enviar Templates', content: [], inbox_ids: [] },
  { id: 9, title: 'Formulário Cadastro', content: [], inbox_ids: [3] },
  { id: 11, title: 'App de outra caixa', content: [], inbox_ids: [4] },
];

const mountBox = () => {
  const store = createStore({
    state: { chat: { id: 1, inbox_id: 3 } },
    getters: { getSelectedChat: state => state.chat },
    modules: {
      dashboardApps: {
        namespaced: true,
        getters: { getRecords: () => DASHBOARD_APPS },
        actions: { get: vi.fn() },
      },
      conversationLabels: { namespaced: true, actions: { get: vi.fn() } },
      inboxAssignableAgents: { namespaced: true, actions: { fetch: vi.fn() } },
    },
  });

  const wrapper = mount(ConversationBox, {
    global: {
      plugins: [store],
      stubs: {
        NextButton: {
          props: ['label'],
          template: '<button>{{ label }}</button>',
        },
      },
    },
  });

  return { wrapper, store };
};

const header = wrapper => wrapper.findComponent({ name: 'ConversationHeader' });
const appBar = wrapper => wrapper.find('[data-testid="dashboard-app-bar"]');
const areMessagesHidden = wrapper =>
  wrapper.find('[data-messages]').element.parentElement.style.display ===
  'none';
const visibleFrames = wrapper =>
  wrapper
    .findAllComponents({ name: 'DashboardAppFrame' })
    .map(frame => frame.props('isVisible'));

// COESA: the Dashboard Apps tab row became items of the header's "⋮" menu plus a back bar.
describe('ConversationBox dashboard apps', () => {
  it('starts on the messages, with no tab row and no app bar', () => {
    const { wrapper } = mountBox();

    expect(wrapper.find('woot-tabs').exists()).toBe(false);
    expect(appBar(wrapper).exists()).toBe(false);
    expect(areMessagesHidden(wrapper)).toBe(false);
    expect(visibleFrames(wrapper)).toEqual([false, false]);
  });

  it('hands the apps of this inbox to the header', () => {
    const { wrapper } = mountBox();

    const appIds = header(wrapper)
      .props('dashboardApps')
      .map(dashboardApp => dashboardApp.id);
    expect(appIds).toEqual([7, 9]);
  });

  it('shows the app chosen in the menu under a slim bar with its title', async () => {
    const { wrapper } = mountBox();

    await header(wrapper).vm.$emit('openDashboardApp', 9);

    expect(visibleFrames(wrapper)).toEqual([false, true]);
    expect(areMessagesHidden(wrapper)).toBe(true);
    expect(appBar(wrapper).text()).toContain('Formulário Cadastro');
    expect(wrapper.find('[data-testid="dashboard-app-back"]').text()).toBe(
      'CONVERSATION.HEADER.BACK_TO_CONVERSATION'
    );
  });

  it('returns to the messages from the back button', async () => {
    const { wrapper } = mountBox();
    await header(wrapper).vm.$emit('openDashboardApp', 7);

    await wrapper.find('[data-testid="dashboard-app-back"]').trigger('click');

    expect(appBar(wrapper).exists()).toBe(false);
    expect(areMessagesHidden(wrapper)).toBe(false);
    expect(visibleFrames(wrapper)).toEqual([false, false]);
  });

  it('stays on the messages when the chosen app is not in this inbox', async () => {
    const { wrapper } = mountBox();

    await header(wrapper).vm.$emit('openDashboardApp', 11);

    expect(appBar(wrapper).exists()).toBe(false);
    expect(areMessagesHidden(wrapper)).toBe(false);
  });

  it('returns to the messages when another conversation opens', async () => {
    const { wrapper, store } = mountBox();
    await header(wrapper).vm.$emit('openDashboardApp', 7);

    store.state.chat = { id: 2, inbox_id: 3 };
    await flushPromises();

    expect(appBar(wrapper).exists()).toBe(false);
    expect(areMessagesHidden(wrapper)).toBe(false);
  });
});
