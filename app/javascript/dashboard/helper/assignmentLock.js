// Coesa: o que o usuário pode fazer com o responsável de uma conversa (o servidor confere de novo).
// - 'free': administrador ou conversation_reassign — troca à vontade;
// - 'transfer': responsável com conversation_transfer — passa para outra pessoa, mas não deixa sem responsável;
// - 'locked': responsável sem essas permissões — só finalizando a conversa.
// - 'taken': conversa aberta de outra pessoa, para quem só vê as próprias conversas da caixa — não pega para si.
// Conversas sem responsável, de bot ou finalizadas ficam 'free' (regras normais do Chatwoot).
export const assignmentMode = (
  conversation,
  userId,
  permissions = [],
  inbox = null
) => {
  const assignee = conversation?.meta?.assignee;
  const assigneeType = conversation?.meta?.assignee_type || 'User';
  const heldByPerson =
    !!assignee && assigneeType === 'User' && conversation.status !== 'resolved';
  if (
    !heldByPerson ||
    permissions.includes('administrator') ||
    permissions.includes('conversation_reassign')
  ) {
    return 'free';
  }
  if (assignee.id !== userId) {
    // eslint-disable-next-line no-use-before-define
    return losesAccessAfterTransfer(inbox, permissions) ? 'taken' : 'free';
  }
  return permissions.includes('conversation_transfer') ? 'transfer' : 'locked';
};

export const isAssignmentLocked = (conversation, userId, permissions = []) =>
  assignmentMode(conversation, userId, permissions) === 'locked';

// Depois de passar a conversa adiante, o usuário deixa de vê-la? (não vê todas as conversas da caixa)
export const losesAccessAfterTransfer = (inbox, permissions = []) => {
  if (permissions.includes('administrator')) return false;
  const roleSeesOnlyOwn =
    permissions.includes('custom_role') &&
    !permissions.includes('conversation_manage');
  return roleSeesOnlyOwn || inbox?.see_all_conversations === false;
};
