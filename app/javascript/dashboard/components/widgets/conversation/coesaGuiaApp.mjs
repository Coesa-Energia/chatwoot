// Escolha do guia pela configuração do Dashboard App, sem título fixo.

export const origemDaUrl = url => {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.origin === 'null' ? null : u.origin;
  } catch (e) {
    return null;
  }
};

const urlDoApp = app => app?.content?.[0]?.url;

// A caixa: inbox_ids vazio/ausente vale para todas; senão precisa conter a caixa.
export const caixaIncluida = (app, inboxId) =>
  !app?.inbox_ids?.length || app.inbox_ids.includes(inboxId);

// Mesmo filtro de hoje (ConversationBox.inboxDashboardApps), sem o guia.
export const appsDaCaixa = (apps, inboxId) =>
  (apps || []).filter(app => caixaIncluida(app, inboxId));

const ehAppGuia = app => app?.content?.[0]?.guia_linha === true;

export const encontrarAppGuia = (apps, inboxId) =>
  appsDaCaixa(apps, inboxId).find(
    app => ehAppGuia(app) && origemDaUrl(urlDoApp(app)) !== null
  ) || null;

// Só o responsável da conversa, e só quando for pessoa (assignee_type vazio
// ou "User"). O agenteId que chega numa mensagem não vale.
export const ehDono = (currentUserId, assigneeId, assigneeType) =>
  currentUserId !== undefined &&
  currentUserId !== null &&
  assigneeId !== undefined &&
  assigneeId !== null &&
  currentUserId === assigneeId &&
  (assigneeType === undefined ||
    assigneeType === null ||
    assigneeType === 'User');

// Devolve { guia, outros }. O app do guia nunca entra em `outros`, seja qual
// for o dono. `guia` é null quando nada aparece na linha.
export const separarApps = ({ apps, chat, currentUserId, currentRole }) => {
  const daCaixa = appsDaCaixa(apps, chat?.inbox_id);
  const outros = daCaixa.filter(app => !ehAppGuia(app));
  const app = encontrarAppGuia(apps, chat?.inbox_id);
  const dono = ehDono(
    currentUserId,
    chat?.meta?.assignee?.id,
    chat?.meta?.assignee_type
  );
  const administrador = currentRole === 'administrator';
  const agenteResponsavel = app?.content?.[0]?.guia_agentes === 'responsavel';
  if (!app || (!administrador && (!agenteResponsavel || !dono))) return { guia: null, outros };
  return {
    guia: { id: app.id, titulo: app.title, url: urlDoApp(app), origem: origemDaUrl(urlDoApp(app)) },
    outros,
  };
};
