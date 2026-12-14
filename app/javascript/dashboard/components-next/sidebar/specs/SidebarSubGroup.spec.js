import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import SidebarSubGroup from '../SidebarSubGroup.vue';
import { LOCAL_STORAGE_KEYS } from 'dashboard/constants/localStorage';
import { provideSidebarContext } from '../provider';

vi.mock('dashboard/composables/store', () => ({
  useMapGetter: () => ref(1),
}));

vi.mock('dashboard/composables/usePolicy', () => ({
  usePolicy: () => ({
    shouldShow: () => true,
  }),
}));

vi.mock('vue-router', () => ({
  useRouter: () => ({
    resolve: () => ({ path: '/' }),
    getRoutes: () => [],
  }),
}));

const children = [
  {
    name: 'Sales-1',
    label: 'Sales',
    to: { name: 'team_conversations' },
  },
];

const mountSubGroup = props => {
  return mount(
    {
      components: { SidebarSubGroup },
      setup() {
        provideSidebarContext({});
      },
      template: '<SidebarSubGroup v-bind="$attrs" />',
    },
    {
      attrs: {
        name: 'Conversation:Teams',
        label: 'Teams',
        icon: 'i-lucide-users',
        children,
        isExpanded: true,
        collapsible: true,
        ...props,
      },
      global: {
        stubs: {
          SidebarGroupLeaf: {
            props: {
              label: { type: String, required: true },
              hideTreeLine: { type: Boolean, default: false },
              thinTreeLine: { type: Boolean, default: false },
            },
            template:
              '<li class="sidebar-leaf" :data-hide-tree-line="String(hideTreeLine)" :data-thin-tree-line="String(thinTreeLine)">{{ label }}</li>',
          },
        },
      },
    }
  );
};

describe('SidebarSubGroup', () => {
  let localStorageStore;

  beforeEach(() => {
    localStorageStore = {};
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: key => localStorageStore[key] || null,
        setItem: (key, value) => {
          localStorageStore[key] = String(value);
        },
        removeItem: key => {
          delete localStorageStore[key];
        },
        clear: () => {
          localStorageStore = {};
        },
      },
      configurable: true,
    });

    window.localStorage.clear();
  });

  it('keeps collapsible sections minimized by default', () => {
    const wrapper = mountSubGroup();

    expect(wrapper.find('button').attributes('aria-expanded')).toBe('false');
    expect(wrapper.find('.sidebar-leaf').isVisible()).toBe(false);
    expect(
      window.localStorage.getItem(LOCAL_STORAGE_KEYS.SIDEBAR_MINIMIZED_SECTIONS)
    ).toBeNull();
  });

  it('keeps sections that are not collapsible expanded', () => {
    const wrapper = mountSubGroup({ collapsible: false });

    expect(wrapper.find('.sidebar-leaf').isVisible()).toBe(true);
  });

  it('renders the tree line on the separator, positioned relative to it', () => {
    const wrapper = mountSubGroup({ showTreeLine: true });
    const button = wrapper.find('button');

    expect(button.classes()).toContain('relative');
    expect(button.classes()).toContain('before:bg-n-slate-4');
    expect(button.classes()).toContain('before:-bottom-1');
  });

  it('renders the end curve on the last separator', () => {
    const wrapper = mountSubGroup({ showTreeLine: true, endTreeLine: true });
    const button = wrapper.find('button');

    expect(button.classes()).toContain('before:h-3');
    expect(button.classes()).toContain('after:border-b-2');
  });

  it('draws nested item tree lines via the leaf connectors', () => {
    const wrapper = mountSubGroup({ showTreeLine: true });

    expect(
      wrapper.find('.sidebar-leaf').attributes('data-hide-tree-line')
    ).toBe('false');
  });

  it('marks nested item connectors as thin', () => {
    const wrapper = mountSubGroup({ showTreeLine: true });

    expect(
      wrapper.find('.sidebar-leaf').attributes('data-thin-tree-line')
    ).toBe('true');
  });

  it('expands and minimizes the section, storing each state by account and section name', async () => {
    const wrapper = mountSubGroup();
    const getStoredSections = () =>
      JSON.parse(
        window.localStorage.getItem(
          LOCAL_STORAGE_KEYS.SIDEBAR_MINIMIZED_SECTIONS
        )
      );

    await wrapper.find('button').trigger('click');

    // Visibility is read only once, at the end: jsdom keeps the first computed style.
    expect(wrapper.find('button').attributes('aria-expanded')).toBe('true');
    expect(getStoredSections()).toEqual({ '1:Conversation:Teams': false });

    await wrapper.find('button').trigger('click');

    expect(wrapper.find('button').attributes('aria-expanded')).toBe('false');
    expect(wrapper.find('.sidebar-leaf').isVisible()).toBe(false);
    expect(getStoredSections()).toEqual({ '1:Conversation:Teams': true });
  });

  it('uses the stored minimized state when mounted again', () => {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEYS.SIDEBAR_MINIMIZED_SECTIONS,
      JSON.stringify({ '1:Conversation:Teams': true })
    );

    const wrapper = mountSubGroup();

    expect(wrapper.find('button').attributes('aria-expanded')).toBe('false');
    expect(wrapper.find('.sidebar-leaf').isVisible()).toBe(false);
  });

  it('uses the stored expanded state when mounted again', () => {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEYS.SIDEBAR_MINIMIZED_SECTIONS,
      JSON.stringify({ '1:Conversation:Teams': false })
    );

    const wrapper = mountSubGroup();

    expect(wrapper.find('button').attributes('aria-expanded')).toBe('true');
    expect(wrapper.find('.sidebar-leaf').isVisible()).toBe(true);
  });

  it('expands a section with no stored state when one of its children is active', () => {
    const wrapper = mountSubGroup({ activeChild: children[0] });

    const storedSections = JSON.parse(
      window.localStorage.getItem(LOCAL_STORAGE_KEYS.SIDEBAR_MINIMIZED_SECTIONS)
    );
    expect(wrapper.find('button').attributes('aria-expanded')).toBe('true');
    expect(storedSections).toEqual({ '1:Conversation:Teams': false });
  });

  it('expands a stored minimized section when one of its children is active', () => {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEYS.SIDEBAR_MINIMIZED_SECTIONS,
      JSON.stringify({ '1:Conversation:Teams': true })
    );

    const wrapper = mountSubGroup({ activeChild: children[0] });

    const storedSections = JSON.parse(
      window.localStorage.getItem(LOCAL_STORAGE_KEYS.SIDEBAR_MINIMIZED_SECTIONS)
    );
    expect(wrapper.find('button').attributes('aria-expanded')).toBe('true');
    expect(wrapper.find('.sidebar-leaf').isVisible()).toBe(true);
    expect(storedSections).toEqual({ '1:Conversation:Teams': false });
  });
});
