// COESA: rarely used management sections are tucked under one "More" group so
// the main menu stays short. Nothing is removed: each section becomes a
// collapsible sub-menu, one click away.
const MORE_GROUP_SECTIONS = [
  'Companies',
  'Reports',
  'Campaigns',
  'Captain',
  'Portals',
];
const INSERT_BEFORE = 'Settings';

const isMoreSection = item => MORE_GROUP_SECTIONS.includes(item.name);

const toSubGroup = section => ({
  ...section,
  collapsible: true,
  showTreeLine: true,
  // The active item of a group is found by name and sections repeat names
  // (Captain and Portals both have "Settings"), so make them unique.
  children: section.children.map(child => ({
    ...child,
    name: `${section.name} ${child.name}`,
  })),
});

// `moreGroup` carries the name, label and icon of the new group. Run this after
// any filter that matches the original item names (seller mode).
export const groupRarelyUsedSections = (items, moreGroup) => {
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
