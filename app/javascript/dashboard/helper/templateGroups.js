// Grupos de templates do WhatsApp (Configurações > Templates > Grupos).
// O servidor manda em cada caixa `template_access: { restricted, groups }` já filtrado para o usuário.

export const isTemplateInGroup = (group, templateName = '') =>
  (group.template_names || []).includes(templateName) ||
  (group.name_prefixes || []).some(prefix => templateName.startsWith(prefix));

// Com o controle ligado, só ficam os templates de algum grupo do usuário (o servidor confere de novo no envio).
export const filterByTemplateAccess = (templates, access) => {
  if (!access?.restricted) return templates;
  const groups = access.groups || [];
  return templates.filter(template =>
    groups.some(group => isTemplateInGroup(group, template.name))
  );
};

export const canSendTemplatesWith = (permissions = []) =>
  !permissions.includes('custom_role') || permissions.includes('template_send');
