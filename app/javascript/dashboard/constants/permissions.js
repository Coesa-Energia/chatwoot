// Ordem e grupos em que as permissões aparecem na tela de Permissões.
export const CUSTOM_ROLE_PERMISSION_GROUPS = [
  {
    key: 'CONVERSATIONS',
    permissions: [
      'conversation_manage',
      'conversation_unassigned_manage',
      'conversation_participating_manage',
      'conversation_transfer',
      'conversation_reassign',
    ],
  },
  {
    key: 'CONTACTS_AND_MESSAGES',
    permissions: [
      'contact_manage',
      'contact_merge_delete',
      'template_send',
      'canned_response_manage',
    ],
  },
  {
    key: 'LABELS_AND_CONTENT',
    permissions: ['label_manage', 'label_manage_all', 'knowledge_base_manage'],
  },
  {
    key: 'REPORTS_AND_INTERFACE',
    permissions: ['report_manage', 'simple_ui'],
  },
];

export const LABEL_MANAGE_PERMISSION = 'label_manage';
export const LABEL_MANAGE_ALL_PERMISSION = 'label_manage_all';
export const CANNED_RESPONSE_MANAGE_PERMISSION = 'canned_response_manage';
export const CONTACT_MERGE_DELETE_PERMISSION = 'contact_merge_delete';
export const TEMPLATE_SEND_PERMISSION = 'template_send';
export const SIMPLE_UI_PERMISSION = 'simple_ui';

// Modelos prontos no formulário de permissões (só preenchem o formulário; dá para ajustar antes de salvar).
// O que cada pessoa vê continua limitado às caixas de entrada em que ela é membro.
export const CUSTOM_ROLE_PRESETS = [
  {
    key: 'SELLER',
    permissions: [
      'conversation_unassigned_manage',
      'conversation_participating_manage',
      'contact_manage',
      'template_send',
      'simple_ui',
    ],
  },
  {
    key: 'SALES_SUPERVISOR',
    permissions: [
      'conversation_manage',
      'conversation_unassigned_manage',
      'conversation_participating_manage',
      'contact_manage',
      'template_send',
      'label_manage',
      'canned_response_manage',
      'report_manage',
      'conversation_reassign',
    ],
  },
  {
    key: 'COLLECTIONS',
    permissions: [
      'conversation_manage',
      'conversation_unassigned_manage',
      'conversation_participating_manage',
      'contact_manage',
      'template_send',
      'conversation_transfer',
    ],
  },
  {
    key: 'SUPPORT',
    permissions: [
      'conversation_manage',
      'conversation_unassigned_manage',
      'conversation_participating_manage',
      'contact_manage',
      'template_send',
      'knowledge_base_manage',
      'conversation_transfer',
    ],
  },
  {
    key: 'MANAGER',
    permissions: [
      'conversation_manage',
      'conversation_unassigned_manage',
      'conversation_participating_manage',
      'contact_manage',
      'contact_merge_delete',
      'template_send',
      'label_manage',
      'canned_response_manage',
      'knowledge_base_manage',
      'report_manage',
      'conversation_reassign',
    ],
  },
  {
    key: 'DIRECTOR',
    permissions: [
      'conversation_manage',
      'conversation_unassigned_manage',
      'conversation_participating_manage',
      'contact_manage',
      'contact_merge_delete',
      'template_send',
      'label_manage_all',
      'canned_response_manage',
      'knowledge_base_manage',
      'report_manage',
      'conversation_reassign',
    ],
  },
  {
    key: 'TRAINEE',
    permissions: ['conversation_participating_manage', 'simple_ui'],
  },
];

export const ROLES = ['agent', 'administrator'];

export const CONVERSATION_PERMISSIONS = [
  'conversation_manage',
  'conversation_unassigned_manage',
  'conversation_participating_manage',
];

export const MANAGE_ALL_CONVERSATION_PERMISSIONS = 'conversation_manage';

export const CONVERSATION_UNASSIGNED_PERMISSIONS =
  'conversation_unassigned_manage';

export const CONVERSATION_PARTICIPATING_PERMISSIONS =
  'conversation_participating_manage';

export const CONTACT_PERMISSIONS = 'contact_manage';

export const REPORTS_PERMISSIONS = 'report_manage';

export const PORTAL_PERMISSIONS = 'knowledge_base_manage';

export const ASSIGNEE_TYPE_TAB_PERMISSIONS = {
  me: {
    count: 'mineCount',
    permissions: [...ROLES, ...CONVERSATION_PERMISSIONS],
  },
  unassigned: {
    count: 'unAssignedCount',
    permissions: [
      ...ROLES,
      MANAGE_ALL_CONVERSATION_PERMISSIONS,
      CONVERSATION_UNASSIGNED_PERMISSIONS,
    ],
  },
  all: {
    count: 'allCount',
    permissions: [
      ...ROLES,
      MANAGE_ALL_CONVERSATION_PERMISSIONS,
      CONVERSATION_PARTICIPATING_PERMISSIONS,
    ],
  },
};
