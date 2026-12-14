import { shallowMount } from '@vue/test-utils';
import ChatListHeader from '../ChatListHeader.vue';

vi.mock('dashboard/composables/useUISettings', async () => {
  const { ref } = await import('vue');
  return {
    useUISettings: () => ({
      uiSettings: ref({}),
      updateUISettings: vi.fn(),
    }),
  };
});

vi.mock('dashboard/composables/useSellerMode', async () => {
  const { ref } = await import('vue');
  return { useSellerMode: () => ({ isSellerMode: ref(false) }) };
});

const mountHeader = props =>
  shallowMount(ChatListHeader, {
    props: {
      pageTitle: 'Conversations',
      hasAppliedFilters: false,
      hasActiveFolders: false,
      activeStatus: 'open',
      isOnExpandedLayout: false,
      conversationStats: { allCount: 12 },
      isListLoading: false,
      ...props,
    },
    global: {
      mocks: { $t: key => key },
    },
  });

const contactFilter = { id: 7, name: 'Jane Doe' };

// COESA: the header has a single "Filters" button (ConversationBasicFilter); the advanced filter is an entry inside it.
const filtersButton = wrapper =>
  wrapper.findComponent({ name: 'ConversationBasicFilter' });

describe('ChatListHeader', () => {
  it('renders the page title and the filters button without filters', () => {
    const wrapper = mountHeader();

    expect(wrapper.find('h1').text()).toBe('Conversations');
    expect(filtersButton(wrapper).props('showAdvancedFilter')).toBe(true);
    expect(wrapper.find('#conversationFilterTeleportTarget').exists()).toBe(
      true
    );
    expect(wrapper.find('[icon="i-lucide-chevron-left"]').exists()).toBe(false);
  });

  it('keeps the page title and the filters button for non contact filters', () => {
    const wrapper = mountHeader({ hasAppliedFilters: true });

    expect(wrapper.find('h1').text()).toBe('Conversations');
    expect(filtersButton(wrapper).props('showAdvancedFilter')).toBe(true);
    expect(wrapper.find('[icon="i-lucide-chevron-left"]').exists()).toBe(true);
  });

  it('names the contact and hides the filters button when scoped to a contact', () => {
    const wrapper = mountHeader({ hasAppliedFilters: true, contactFilter });

    expect(wrapper.find('h1').text()).toBe('Jane Doe');
    expect(filtersButton(wrapper).exists()).toBe(false);
    expect(wrapper.find('[icon="i-lucide-chevron-left"]').exists()).toBe(true);
  });

  it('falls back to the page title when the scoped contact has no name', () => {
    const wrapper = mountHeader({
      hasAppliedFilters: true,
      contactFilter: { id: 7, name: '' },
    });

    expect(wrapper.find('h1').text()).toBe('Conversations');
    expect(filtersButton(wrapper).exists()).toBe(false);
  });

  it('keeps the folder controls when a folder is active', () => {
    const wrapper = mountHeader({
      hasAppliedFilters: true,
      hasActiveFolders: true,
      contactFilter,
    });

    expect(wrapper.find('h1').text()).toBe('Conversations');
    expect(wrapper.find('[icon="i-lucide-pen-line"]').exists()).toBe(true);
    expect(wrapper.find('[icon="i-lucide-trash-2"]').exists()).toBe(true);
    // The pen button edits the folder, so the popover does not repeat the advanced filter.
    expect(filtersButton(wrapper).props('showAdvancedFilter')).toBe(false);
  });

  it('hands the quick filters to the popover and relays what it asks for', () => {
    const quickFilters = [{ key: 'unread', label: 'Unread', active: true }];
    const wrapper = mountHeader({ quickFilters });
    const filters = filtersButton(wrapper);

    expect(filters.props('quickFilters')).toEqual(quickFilters);

    filters.vm.$emit('toggleQuickFilter', 'unread');
    filters.vm.$emit('openAdvancedFilter');

    expect(wrapper.emitted('toggleQuickFilter')).toEqual([['unread']]);
    expect(wrapper.emitted('filtersModal')).toHaveLength(1);
  });
});
