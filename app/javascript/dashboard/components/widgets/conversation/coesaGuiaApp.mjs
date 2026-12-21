// Escolha do aplicativo "Guia da conversa" e regra de dono. Sem dependências.
// transitório: vira configuração (PADRAO-CHAT-UTIL-2112, TEC-09 28/12, TEC-08 tela 30/12)
export const TITULO_GUIA = 'Guia da conversa';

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

const ehTituloGuia = app => app?.title === TITULO_GUIA;

export const encontrarAppGuia = (apps, inboxId) =>
  appsDaCaixa(apps, inboxId).find(
    app => ehTituloGuia(app) && origemDaUrl(urlDoApp(app)) !== null
  ) || null;

// transitório: vira configuração (PADRAO-CHAT-UTIL-2112, TEC-09 28/12, TEC-08 tela 30/12)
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
export const separarApps = ({ apps, chat, currentUserId }) => {
  const daCaixa = appsDaCaixa(apps, chat?.inbox_id);
  const outros = daCaixa.filter(app => !ehTituloGuia(app));
  const app = encontrarAppGuia(apps, chat?.inbox_id);
  const dono = ehDono(
    currentUserId,
    chat?.meta?.assignee?.id,
    chat?.meta?.assignee_type
  );
  if (!app || !dono) return { guia: null, outros };
  return {
    guia: { id: app.id, url: urlDoApp(app), origem: origemDaUrl(urlDoApp(app)) },
    outros,
  };
};
