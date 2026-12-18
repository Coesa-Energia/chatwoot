// Filtro da tela de etiquetas: todas, só as gerais (sem time) ou as de um time.
export const ALL = 'all';
export const GLOBAL = 'global';

export const matchesTeamFilter = (label, filter) => {
  if (filter === ALL) return true;
  if (filter === GLOBAL) return !label.team_id;
  return label.team_id === filter;
};

// Opções que aparecem: todas, gerais (se houver) e cada time que tem etiqueta, por ordem de nome.
export const teamFilterOptions = (labels, teamName) => {
  const counts = new Map();
  labels.forEach(label => {
    const key = label.team_id || GLOBAL;
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  const teams = [...counts.keys()]
    .filter(key => key !== GLOBAL)
    .map(id => ({ value: id, label: teamName(id), count: counts.get(id) }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const global = counts.has(GLOBAL)
    ? [{ value: GLOBAL, label: null, count: counts.get(GLOBAL) }]
    : [];
  return [
    { value: ALL, label: null, count: labels.length },
    ...global,
    ...teams,
  ];
};
