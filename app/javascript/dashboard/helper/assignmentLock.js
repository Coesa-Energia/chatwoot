// Coesa: o responsável não tira a conversa de si (nem passa para outra pessoa) enquanto ela não estiver
// finalizada. Administradores e perfis com conversation_reassign transferem. O servidor confere de novo.
export const isAssignmentLocked = (conversation, userId, permissions = []) => {
  const assignee = conversation?.meta?.assignee;
  const assigneeType = conversation?.meta?.assignee_type || 'User';
  return (
    !!assignee &&
    assigneeType === 'User' &&
    assignee.id === userId &&
    conversation.status !== 'resolved' &&
    !permissions.includes('administrator') &&
    !permissions.includes('conversation_reassign')
  );
};
