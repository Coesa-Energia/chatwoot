import { flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';
import SidebarCollapsedPopover from '../SidebarCollapsedPopover.vue';
import { groupRarelyUsedSections } from '../moreGroup';

vi.mock('dashboard/composables/store', () => ({
  useMapGetter: () => ref(false),
}));

vi.mock('../provider', () => ({
  useSidebarContext: () => ({
    isAllowed: to => !to.blocked,
    sidebarWidth: ref(56),
  }),
}));

const leaf = (name, blocked = false) => ({
  name,
  label: name,
  to: { name, blocked },
});

const section = (name, children) => ({
  name,
  label: name,
  icon: `i-${name}`,
  children,
});

const moreGroup = () =>
  groupRarelyUsedSections(
    [
      section('Reports', [leaf('Report Overview'), leaf('Reports Agent')]),
      section('Campaigns', [leaf('SMS', true)]),
      section('Captain', [leaf('Playground'), leaf('Settings')]),
      section('Portals', [leaf('Articles'), leaf('Settings')]),
    ],
    { name: 'More', label: 'More', icon: 'i-lucide-layout-grid' }
  )[0];

const mountPopover = async props => {
  const group = moreGroup();
  const wrapper = mount(SidebarCollapsedPopover, {
    props: { label: group.label, children: group.children, ...props },
    global: {
      stubs: {
        Icon: true,
        RouterLink: { props: ['to'], template: '<a><slot /></a>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
    },
  });
  await flushPromises();
  return wrapper;
};

const subMenuLabels = wrapper =>
  wrapper.findAll('li.group\\/sidebar-section').map(item => item.text());

describe('SidebarCollapsedPopover with nested sub-menus', () => {
  it('lists the accessible sub-menus minimized', async () => {
    const wrapper = await mountPopover();

    expect(subMenuLabels(wrapper)).toEqual(['Reports', 'Captain', 'Portals']);
    expect(wrapper.findAll('a')).toHaveLength(0);
  });

  it('shows the items of a sub-menu when it is opened', async () => {
    const wrapper = await mountPopover();

    await wrapper.find('li.group\\/sidebar-section button').trigger('click');

    expect(wrapper.findAll('a').map(link => link.text())).toEqual([
      'Report Overview',
      'Reports Agent',
    ]);
  });

  it('opens only the sub-menu that holds the active item', async () => {
    const portalsSettings = moreGroup().children[3].children[1];

    const wrapper = await mountPopover({ activeChild: portalsSettings });

    const links = wrapper.findAll('a');
    expect(links.map(link => link.text())).toEqual(['Articles', 'Settings']);
    expect(links[1].classes()).toContain('text-n-slate-12');
    expect(links[0].classes()).not.toContain('text-n-slate-12');
  });
});
