import { isAssignmentLocked } from '../assignmentLock';

const mine = { status: 'open', meta: { assignee: { id: 7 } } };

describe('isAssignmentLocked', () => {
  it('locks an open conversation assigned to the agent', () => {
    expect(isAssignmentLocked(mine, 7, ['agent'])).toBe(true);
  });

  it('does not lock conversations of other people, unassigned or resolved ones', () => {
    expect(isAssignmentLocked(mine, 8, ['agent'])).toBe(false);
    expect(isAssignmentLocked({ status: 'open', meta: {} }, 7, ['agent'])).toBe(
      false
    );
    expect(
      isAssignmentLocked({ ...mine, status: 'resolved' }, 7, ['agent'])
    ).toBe(false);
  });

  it('lets administrators and conversation_reassign transfer', () => {
    expect(isAssignmentLocked(mine, 7, ['administrator'])).toBe(false);
    expect(
      isAssignmentLocked(mine, 7, ['custom_role', 'conversation_reassign'])
    ).toBe(false);
  });

  it('does not lock conversations held by a bot', () => {
    const botHeld = {
      status: 'open',
      meta: { assignee: { id: 7 }, assignee_type: 'AgentBot' },
    };
    expect(isAssignmentLocked(botHeld, 7, ['agent'])).toBe(false);
  });
});
