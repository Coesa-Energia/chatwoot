// COESA: rarely used management sections are tucked under one "More" group so
// the main menu stays short. Nothing is removed: each section becomes a
// collapsible sub-menu, one click away.
export const MORE_GROUP_SECTIONS = [
  'Companies',
  'Reports',
  'Campaigns',
  'Captain',
  'Portals',
];
// Where each section goes is an account setting (settings.sidebar_sections).
export const SECTION_PLACEMENTS = {
  MENU: 'menu',
  MORE: 'more',
  HIDDEN: 'hidden',
};
const INSERT_BEFORE = 'Settings';

export const sectionPlacement = (name, placements) =>
  placements?.[name] || SECTION_PLACEMENTS.MORE;

const toSubGroup = section => {
  // A section that is a single page (the help center) is a plain link.
  if (!section.children) return section;
  return {
    ...section,
    collapsible: true,
    showTreeLine: true,
    // The active item of a group is found by name and sections repeat names
    // (Captain and Reports, say), so make them unique.
    children: section.children.map(child => ({
      ...child,
      name: `${section.name} ${child.name}`,
    })),
  };
};

// `moreGroup` carries the name, label and icon of the new group. Run this after
// any filter that matches the original item names (seller mode).
export const groupRarelyUsedSections = (allItems, moreGroup, placements) => {
  const placementOf = item =>
    MORE_GROUP_SECTIONS.includes(item.name)
      ? sectionPlacement(item.name, placements)
      : SECTION_PLACEMENTS.MENU;
  const items = allItems.filter(
    item => placementOf(item) !== SECTION_PLACEMENTS.HIDDEN
  );
  const isMoreSection = item => placementOf(item) === SECTION_PLACEMENTS.MORE;
  const subGroups = items.filter(isMoreSection).map(toSubGroup);
  if (!subGroups.length) return items;

  const rest = items.filter(item => !isMoreSection(item));
  const settingsIndex = rest.findIndex(item => item.name === INSERT_BEFORE);
  const insertAt = settingsIndex === -1 ? rest.length : settingsIndex;

  return [
    ...rest.slice(0, insertAt),
    { ...moreGroup, children: subGroups },
    ...rest.slice(insertAt),
  ];
};
