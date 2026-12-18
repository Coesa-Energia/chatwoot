import {
  ALL,
  GLOBAL,
  matchesTeamFilter,
  teamFilterOptions,
} from '../labelTeamFilter';

const labels = [
  { id: 1, team_id: null },
  { id: 2, team_id: 3 },
  { id: 3, team_id: 1 },
  { id: 4, team_id: 3 },
];
const names = { 1: 'vendas', 3: 'suporte' };

describe('labelTeamFilter', () => {
  it('keeps everything, only global labels or one team', () => {
    const ids = filter =>
      labels.filter(l => matchesTeamFilter(l, filter)).map(l => l.id);
    expect(ids(ALL)).toEqual([1, 2, 3, 4]);
    expect(ids(GLOBAL)).toEqual([1]);
    expect(ids(3)).toEqual([2, 4]);
  });

  it('lists all, global and the teams that have labels, sorted by name', () => {
    expect(teamFilterOptions(labels, id => names[id])).toEqual([
      { value: ALL, label: null, count: 4 },
      { value: GLOBAL, label: null, count: 1 },
      { value: 3, label: 'suporte', count: 2 },
      { value: 1, label: 'vendas', count: 1 },
    ]);
  });

  it('leaves out the global option when every label has a team', () => {
    const options = teamFilterOptions([{ team_id: 1 }], id => names[id]);
    expect(options.map(o => o.value)).toEqual([ALL, 1]);
  });
});
