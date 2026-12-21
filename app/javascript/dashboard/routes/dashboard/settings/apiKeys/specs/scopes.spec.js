import { FULL_ACCESS, parseScope, scopesFromLevels } from '../scopes';

describe('scopesFromLevels', () => {
  it('turns the level chosen for each area into a permission and skips areas without access', () => {
    expect(
      scopesFromLevels({
        conversations: 'write',
        messages: '',
        reports: 'read',
      })
    ).toEqual(['conversations:write', 'reports:read']);
  });

  it('sends only full access when it is on', () => {
    expect(scopesFromLevels({ conversations: 'read' }, true)).toEqual([
      FULL_ACCESS,
    ]);
  });

  it('is empty when nothing was chosen, so the form cannot be saved', () => {
    expect(scopesFromLevels({ conversations: '' })).toEqual([]);
  });
});

describe('parseScope', () => {
  it('splits area and level', () => {
    expect(parseScope('knowledge_base:write')).toEqual({
      area: 'knowledge_base',
      level: 'write',
    });
  });
});
