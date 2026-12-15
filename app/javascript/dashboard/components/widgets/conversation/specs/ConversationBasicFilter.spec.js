import { ref } from 'vue';
import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import ConversationBasicFilter from '../ConversationBasicFilter.vue';

// vitest loads @vueuse/core with its own copy of Vue, so its refs would not re-render the popover.
vi.mock('@vueuse/core', async importOriginal => ({
  ...(await importOriginal()),
  useToggle: () => {
    const value = ref(false);
    const toggle = next => {
      value.value = typeof next === 'boolean' ? next : !value.value;
    };
    return [value, toggle];
  },
}));

const route = { params: { accountId: '1' } };
const push = vi.fn();
vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ push }),
}));

const labels = [
  { id: 1, title: 'importante', color: '#f00' },
  { id: 2, title: 'indicacao', color: '#0f0' },
];

vi.mock('@vueuse/components', () => ({ vOnClickOutside: {} }));

vi.mock('dashboard/composables/useUISettings', () => ({
  useUISettings: () => ({ updateUISettings: vi.fn() }),
}));

vi.mock('dashboard/composables/emitter', () => ({ useEmitter: vi.fn() }));

vi.mock('dashboard/composables/useSellerMode', () => ({
  useSellerMode: () => ({ isSellerMode: ref(false) }),
  SELLER_MODE_STATUS_FILTERS: ['open', 'resolved', 'all'],
  SELLER_MODE_SORT_OPTIONS: ['last_activity_at_desc', 'last_activity_at_asc'],
}));

const mountFilter = ({ props = {}, status = 'open' } = {}) =>
  mount(ConversationBasicFilter, {
    props: {
      isOnExpandedLayout: false,
      showAdvancedFilter: true,
      ...props,
    },
    global: {
      plugins: [
        createStore({
          getters: {
            getChatStatusFilter: () => status,
            getChatSortFilter: () => 'last_activity_at_desc',
            'labels/getLabelsOnSidebar': () => labels,
          },
        }),
      ],
      stubs: { SelectMenu: true },
    },
  });

const filtersButton = wrapper =>
  wrapper.find('[data-testid="chat-list-filters"]');

const openPopover = async props => {
  const wrapper = mountFilter({ props });
  await filtersButton(wrapper).trigger('click');
  return wrapper;
};

// COESA: one "Filters" button holds the status, the sort, the advanced filter and the layout
// (the quick filters sit in the chat list itself).
describe('ConversationBasicFilter', () => {
  it('keeps everything closed until the Filters button is clicked', async () => {
    const wrapper = mountFilter();

    const advanced = '[data-testid="chat-list-advanced-filter"]';
    expect(wrapper.find(advanced).exists()).toBe(false);

    await filtersButton(wrapper).trigger('click');

    expect(wrapper.find(advanced).exists()).toBe(true);
  });

  it('opens the advanced filter from its entry and closes the popover', async () => {
    const wrapper = await openPopover();

    await wrapper
      .find('[data-testid="chat-list-advanced-filter"]')
      .trigger('click');

    expect(wrapper.emitted('openAdvancedFilter')).toHaveLength(1);
    expect(
      wrapper.find('[data-testid="chat-list-advanced-filter"]').exists()
    ).toBe(false);
  });

  it('leaves the advanced filter out when it is not allowed', async () => {
    const wrapper = await openPopover({ showAdvancedFilter: false });

    expect(
      wrapper.find('[data-testid="chat-list-advanced-filter"]').exists()
    ).toBe(false);
  });

  it('toggles the list layout from its entry', async () => {
    const wrapper = await openPopover();
    const layout = wrapper.find('[data-testid="chat-list-layout"]');

    expect(layout.attributes('label')).toBe('CHAT_LIST.EXPAND_LIST');

    await layout.trigger('click');

    expect(wrapper.emitted('toggleLayout')).toHaveLength(1);
  });

  describe('active look of the Filters button', () => {
    it('stays neutral on the default list', () => {
      expect(filtersButton(mountFilter()).attributes('color')).toBe('slate');
    });

    it('takes the brand colour for a status other than open', () => {
      const wrapper = mountFilter({ status: 'resolved' });

      expect(filtersButton(wrapper).attributes('color')).toBe('blue');
    });

    it('takes the brand colour while an advanced filter or a folder is applied', () => {
      const wrapper = mountFilter({ props: { showStatusFilter: false } });

      expect(filtersButton(wrapper).attributes('color')).toBe('blue');
    });
  });

  // COESA: labels left the side menu and are picked here.
  describe('labels', () => {
    afterEach(() => {
      route.params = { accountId: '1' };
      push.mockClear();
    });

    it('opens the conversations of the picked label', async () => {
      const wrapper = await openPopover();
      const chips = wrapper.findAll('[data-testid="chat-list-labels"] button');

      expect(chips.map(chip => chip.text())).toEqual([
        'importante',
        'indicacao',
      ]);
      await chips[1].trigger('click');

      expect(push).toHaveBeenCalledWith({
        name: 'label_conversations',
        params: { accountId: '1', label: 'indicacao' },
      });
    });

    it('clears the label when the active one is picked again', async () => {
      route.params = { accountId: '1', label: 'importante' };
      const wrapper = await openPopover();
      const chip = wrapper.find('[data-testid="chat-list-labels"] button');

      expect(chip.attributes('aria-pressed')).toBe('true');
      expect(filtersButton(wrapper).attributes('color')).toBe('blue');
      await chip.trigger('click');

      expect(push).toHaveBeenCalledWith({
        name: 'home',
        params: { accountId: '1' },
      });
    });
  });
});
