// Mensagens entre o Chatwoot e a página do guia. Nenhum texto de cliente passa.
export const VERSAO = 1;
export const ALTURA_MIN = 44;
export const ALTURA_MAX = 260;
export const ALTURA_INICIAL = 46;

const inteiro = v => Number.isInteger(v);

// Chatwoot -> página. Só campos listados; nunca "*" (o destino é a origem).
export const montarMensagem = ({
  conversaId,
  agenteId,
  novo,
  janelaBaixa,
  escuro,
}) => ({
  event: 'coesaGuia',
  data: {
    conversaId,
    agenteId,
    novo: Boolean(novo),
    janelaBaixa: Boolean(janelaBaixa),
    escuro: Boolean(escuro),
    versao: VERSAO,
  },
});

// Lado da página: lê a mensagem do Chatwoot. `versao` só vale dentro de `data`.
export const lerMensagemChatwoot = raw => {
  if (!raw || raw.event !== 'coesaGuia') return null;
  const { data } = raw;
  if (!data || typeof data !== 'object' || data.versao !== VERSAO) return null;
  if (!inteiro(data.conversaId)) return null;
  return data;
};

// Página -> Chatwoot. Devolve {tipo, altura?} ou null.
export const lerResposta = texto => {
  if (texto && typeof texto === 'object' && texto.type === 'coesa-guia-renovar') {
    return { tipo: 'renovar' };
  }
  if (typeof texto !== 'string') return null;
  if (texto === 'coesa-guia:contexto') return { tipo: 'contexto' };
  if (texto === 'coesa-guia:visivel') return { tipo: 'visivel' };
  if (texto === 'coesa-guia:oculto') return { tipo: 'oculto' };
  const m = /^coesa-guia:altura:(0|[1-9]\d{0,3})$/.exec(texto);
  if (!m) return null;
  const altura = Number(m[1]);
  // 0 vale como escondida; fora de 44 a 260 (e não 0) é ignorada
  if (altura !== 0 && (altura < ALTURA_MIN || altura > ALTURA_MAX)) return null;
  return { tipo: 'altura', altura };
};

// Confere origem e janela antes de ler. Qualquer falha ignora.
export const aceitarEvento = (evento, { origem, janela }) => {
  if (!origem || !janela) return null;
  if (!evento || evento.origin !== origem || evento.source !== janela) {
    return null;
  }
  return lerResposta(evento.data);
};
