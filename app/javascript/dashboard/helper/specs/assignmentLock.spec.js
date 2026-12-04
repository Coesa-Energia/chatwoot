import {
  assignmentMode,
  isAssignmentLocked,
  losesAccessAfterTransfer,
} from '../assignmentLock';

const mine = { status: 'open', meta: { assignee: { id: 7 } } };

describe('assignmentMode', () => {
  it('locks an open conversation assigned to the agent', () => {
    expect(assignmentMode(mine, 7, ['agent'])).toBe('locked');
    expect(isAssignmentLocked(mine, 7, ['agent'])).toBe(true);
  });

  it('lets conversation_transfer hand the conversation to someone else', () => {
    expect(
      assignmentMode(mine, 7, ['custom_role', 'conversation_transfer'])
    ).toBe('transfer');
  });

  it('leaves other people, unassigned and resolved conversations free', () => {
    expect(assignmentMode(mine, 8, ['agent'])).toBe('free');
    expect(assignmentMode({ status: 'open', meta: {} }, 7, ['agent'])).toBe(
      'free'
    );
    expect(assignmentMode({ ...mine, status: 'resolved' }, 7, ['agent'])).toBe(
      'free'
    );
  });

  it('lets administrators and conversation_reassign change anything', () => {
    expect(assignmentMode(mine, 7, ['administrator'])).toBe('free');
    expect(
      assignmentMode(mine, 7, ['custom_role', 'conversation_reassign'])
    ).toBe('free');
  });

  it('keeps who only sees own conversations from taking someone else conversation', () => {
    expect(
      assignmentMode(mine, 8, ['agent'], { see_all_conversations: false })
    ).toBe('taken');
    expect(
      assignmentMode(mine, 8, ['agent'], { see_all_conversations: true })
    ).toBe('free');
  });

  it('does not lock conversations held by a bot', () => {
    const botHeld = {
      status: 'open',
      meta: { assignee: { id: 7 }, assignee_type: 'AgentBot' },
    };
    expect(assignmentMode(botHeld, 7, ['agent'])).toBe('free');
  });
});

describe('losesAccessAfterTransfer', () => {
  it('is true when the agent does not see every conversation of the inbox', () => {
    expect(
      losesAccessAfterTransfer({ see_all_conversations: false }, ['agent'])
    ).toBe(true);
    expect(
      losesAccessAfterTransfer({ see_all_conversations: true }, [
        'custom_role',
        'conversation_participating_manage',
      ])
    ).toBe(true);
  });

  it('is false for administrators and for who sees the whole inbox', () => {
    expect(
      losesAccessAfterTransfer({ see_all_conversations: false }, [
        'administrator',
      ])
    ).toBe(false);
    expect(
      losesAccessAfterTransfer({ see_all_conversations: true }, [
        'custom_role',
        'conversation_manage',
      ])
    ).toBe(false);
  });
});
