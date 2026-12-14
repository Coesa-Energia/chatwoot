import { flushPromises, mount } from '@vue/test-utils';
import { nextTick, reactive, ref } from 'vue';
import SidebarGroup from '../SidebarGroup.vue';
import { groupRarelyUsedSections } from '../moreGroup';
import { LOCAL_STORAGE_KEYS } from 'dashboard/constants/localStorage';

const route = reactive({ path: '/', name: '', params: {} });
const push = vi.fn();
const expandedItem = ref(null);

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ push }),
}));

vi.mock('dashboard/composables/store', () => ({
  useMapGetter: () => ref(1),
}));

vi.mock('../provider', () => ({
  useSidebarContext: () => ({
    expandedItem,
    setExpandedItem: name => {
      expandedItem.value = expandedItem.value === name ? null : name;
    },
    resolvePath: to => to.path,
    resolvePermissions: () => [],
    resolveFeatureFlag: () => '',
    isAllowed: to => !to.blocked,
    isCollapsed: ref(false),
    isResizing: ref(false),
  }),
  usePopoverState: () => ({
    activePopover: ref(null),
    setActivePopover: () => {},
    closeActivePopover: () => {},
    scheduleClose: () => {},
    cancelClose: () => {},
  }),
}));

const leaf = (name, path, blocked = false) => ({
  name,
  label: name,
  to: { path, blocked },
});

const section = (name, children) => ({
  name,
  label: name,
  icon: `i-${name}`,
  children,
});

const buildMoreGroup = sections =>
  groupRarelyUsedSections(sections, {
    name: 'More',
    label: 'More',
    icon: 'i-lucide-layout-grid',
  })[0];

const moreSections = () => [
  section('Reports', [
    leaf('Report Overview', '/reports/overview'),
    leaf('Reports Agent', '/reports/agent'),
  ]),
  section('Captain', [
    leaf('Playground', '/captain/playground'),
    leaf('Settings', '/captain/settings'),
  ]),
  section('Portals', [
    leaf('Articles', '/portals/articles'),
    leaf('Settings', '/portals/settings'),
  ]),
];

const mountGroup = async group => {
  const wrapper = mount(SidebarGroup, {
    props: group,
    global: {
      stubs: {
        Policy: { template: '<li><slot /></li>' },
        SidebarGroupHeader: {
          props: { label: { type: String, default: '' }, isExpanded: Boolean },
          emits: ['toggle'],
          template:
            '<button class="group-header" :data-expanded="String(isExpanded)" @click="$emit(\'toggle\')">{{ label }}</button>',
        },
        SidebarGroupLeaf: {
          props: { label: { type: String, default: '' }, active: Boolean },
          template:
            '<li class="sidebar-leaf" :data-active="String(active)">{{ label }}</li>',
        },
      },
    },
  });
  // The group opens itself after mount, once the active route is known.
  await flushPromises();
  return wrapper;
};

const subMenu = (wrapper, label) => wrapper.find(`button[title="${label}"]`);

describe('SidebarGroup with nested sub-menus', () => {
  beforeEach(() => {
    window.localStorage.clear();
    expandedItem.value = null;
    route.path = '/conversations';
  });

  it('opens the group and only the sub-menu that holds the active route', async () => {
    route.path = '/portals/settings';

    const wrapper = await mountGroup(buildMoreGroup(moreSections()));

    expect(wrapper.find('.group-header').attributes('data-expanded')).toBe(
      'true'
    );
    expect(subMenu(wrapper, 'Portals').attributes('aria-expanded')).toBe(
      'true'
    );
    expect(subMenu(wrapper, 'Captain').attributes('aria-expanded')).toBe(
      'false'
    );
    expect(subMenu(wrapper, 'Reports').attributes('aria-expanded')).toBe(
      'false'
    );
    const activeLeaves = wrapper.findAll('.sidebar-leaf[data-active="true"]');
    expect(activeLeaves).toHaveLength(1);
    expect(activeLeaves[0].isVisible()).toBe(true);
    expect(
      JSON.parse(
        window.localStorage.getItem(
          LOCAL_STORAGE_KEYS.SIDEBAR_MINIMIZED_SECTIONS
        )
      )
    ).toEqual({ '1:More:Portals': false });
  });

  it('opens a group of sub-menus without navigating, leaving them minimized', async () => {
    const wrapper = await mountGroup(buildMoreGroup(moreSections()));

    await wrapper.find('.group-header').trigger('click');

    expect(push).not.toHaveBeenCalled();
    expect(subMenu(wrapper, 'Reports').isVisible()).toBe(true);
    expect(subMenu(wrapper, 'Reports').attributes('aria-expanded')).toBe(
      'false'
    );
    expect(
      wrapper.findAll('.sidebar-leaf').some(item => item.isVisible())
    ).toBe(false);
  });

  it('still navigates to the first item when a group with direct items opens', async () => {
    const contacts = section('Contacts', [
      leaf('All Contacts', '/contacts'),
      leaf('Active', '/contacts/active'),
    ]);
    const wrapper = await mountGroup(contacts);

    await wrapper.find('.group-header').trigger('click');

    expect(push).toHaveBeenCalledWith(contacts.children[0].to);
  });

  it('opens again every time a route inside it becomes active', async () => {
    route.path = '/reports/overview';
    const wrapper = await mountGroup(buildMoreGroup(moreSections()));

    route.path = '/conversations';
    expandedItem.value = 'Conversation';
    await nextTick();
    route.path = '/reports/agent';
    await nextTick();

    expect(expandedItem.value).toBe('More');
    expect(subMenu(wrapper, 'Reports').attributes('aria-expanded')).toBe(
      'true'
    );
  });

  it('hides sub-menus without accessible items, and the group when none is left', async () => {
    const campaigns = section('Campaigns', [leaf('SMS', '/campaigns', true)]);
    const withReports = await mountGroup(
      buildMoreGroup([...moreSections(), campaigns])
    );
    const onlyBlocked = await mountGroup(buildMoreGroup([campaigns]));

    expect(subMenu(withReports, 'Reports').exists()).toBe(true);
    expect(subMenu(withReports, 'Campaigns').exists()).toBe(false);
    expect(onlyBlocked.find('.group-header').exists()).toBe(false);
  });
});
