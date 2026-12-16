import { groupRarelyUsedSections } from '../moreGroup';

const moreGroup = { name: 'More', label: 'More', icon: 'i-lucide-layout-grid' };

const section = (name, childNames) => ({
  name,
  label: name,
  icon: `i-${name}`,
  activeOn: [`${name}_route`],
  children: childNames.map(childName => ({
    name: childName,
    label: childName,
    to: { name: `${name}_${childName}` },
  })),
});

const menuItems = () => [
  { name: 'Inbox', label: 'Inbox', to: { name: 'inbox_view' } },
  section('Conversation', ['All']),
  section('Contacts', ['All Contacts']),
  section('Companies', ['All Companies']),
  section('Reports', ['Report Overview']),
  section('Campaigns', ['SMS']),
  section('Captain', ['Playground', 'Settings']),
  section('Portals', ['Articles', 'Settings']),
  section('Settings', ['Settings Agents']),
];

describe('groupRarelyUsedSections', () => {
  it('moves the rarely used sections into one group right before Settings', () => {
    const items = groupRarelyUsedSections(menuItems(), moreGroup);

    expect(items.map(item => item.name)).toEqual([
      'Inbox',
      'Conversation',
      'Contacts',
      'More',
      'Settings',
    ]);
    expect(items[3]).toMatchObject(moreGroup);
    expect(items[3].children.map(child => child.name)).toEqual([
      'Companies',
      'Reports',
      'Campaigns',
      'Captain',
      'Portals',
    ]);
  });

  it('turns each moved section into a collapsible sub-menu that keeps its own data', () => {
    const [reports] = groupRarelyUsedSections(
      [section('Reports', ['Report Overview'])],
      moreGroup
    )[0].children;

    expect(reports).toMatchObject({
      name: 'Reports',
      label: 'Reports',
      icon: 'i-Reports',
      activeOn: ['Reports_route'],
      collapsible: true,
      showTreeLine: true,
    });
    expect(reports.children).toEqual([
      {
        name: 'Reports Report Overview',
        label: 'Report Overview',
        to: { name: 'Reports_Report Overview' },
      },
    ]);
  });

  it('keeps item names unique across the sub-menus', () => {
    const more = groupRarelyUsedSections(menuItems(), moreGroup)[3];
    const names = more.children.flatMap(subGroup =>
      subGroup.children.map(child => child.name)
    );

    expect(names).toContain('Captain Settings');
    expect(names).toContain('Portals Settings');
    expect(new Set(names).size).toBe(names.length);
  });

  it('groups only the sections that are left after an earlier filter', () => {
    const sellerItems = menuItems().filter(item => item.name !== 'Companies');
    const more = groupRarelyUsedSections(sellerItems, moreGroup)[3];

    expect(more.children.map(child => child.name)).toEqual([
      'Reports',
      'Campaigns',
      'Captain',
      'Portals',
    ]);
  });

  it('omits the group when no section is left to move', () => {
    const items = menuItems().filter(item =>
      ['Inbox', 'Conversation', 'Contacts', 'Settings'].includes(item.name)
    );

    expect(groupRarelyUsedSections(items, moreGroup)).toEqual(items);
  });

  it('follows the account setting for each section', () => {
    const items = groupRarelyUsedSections(menuItems(), moreGroup, {
      Portals: 'menu',
      Campaigns: 'hidden',
      Companies: 'hidden',
    });

    expect(items.map(item => item.name)).toEqual([
      'Inbox',
      'Conversation',
      'Contacts',
      'Portals',
      'More',
      'Settings',
    ]);
    expect(items[4].children.map(child => child.name)).toEqual([
      'Reports',
      'Captain',
    ]);
  });

  it('drops the group when every section is in the menu or hidden', () => {
    const items = groupRarelyUsedSections(menuItems(), moreGroup, {
      Companies: 'hidden',
      Reports: 'menu',
      Campaigns: 'hidden',
      Captain: 'hidden',
      Portals: 'menu',
    });

    expect(items.map(item => item.name)).toEqual([
      'Inbox',
      'Conversation',
      'Contacts',
      'Reports',
      'Portals',
      'Settings',
    ]);
  });

  it('adds the group at the end when Settings is not in the menu', () => {
    const items = groupRarelyUsedSections(
      [section('Reports', ['Report Overview']), section('Contacts', ['All'])],
      moreGroup
    );

    expect(items.map(item => item.name)).toEqual(['Contacts', 'More']);
  });

  it('keeps a section without sub-items as a plain link', () => {
    const portals = { name: 'Portals', label: 'Help', to: '/portals' };
    const [more] = groupRarelyUsedSections([portals], { name: 'More' });
    expect(more.children).toEqual([portals]);
  });
});
