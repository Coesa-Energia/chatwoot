// Assinatura das mensagens: só ids e tamanhos, nenhum texto sai daqui.
export const JANELA = 20;

const ids = msgs =>
  (msgs || []).map(m => m?.id).filter(id => Number.isFinite(id));

export const maiorId = msgs => Math.max(0, ...ids(msgs));

// Piso fixo ao abrir a conversa: mensagens mais antigas que ele (carregadas
// depois, ao rolar para cima) nunca entram na assinatura.
export const pisoInicial = msgs => {
  const todos = ids(msgs).sort((a, b) => a - b);
  return todos.length ? todos.slice(-JANELA)[0] : 0;
};

const tamanho = a =>
  typeof a?.transcribed_text === 'string' ? a.transcribed_text.length : 0;

export const assinatura = (msgs, piso = 0) => {
  const recentes = (msgs || [])
    .filter(m => Number.isFinite(m?.id) && m.id >= piso)
    .sort((a, b) => a.id - b.id)
    .slice(-JANELA);
  const partes = recentes.flatMap(m =>
    (m.attachments || []).map(a => `${m.id}.${a?.id}:${tamanho(a)}`)
  );
  return `${maiorId(msgs)}|${partes.join(',')}`;
};

// Uma conversa por vez. A primeira leitura de uma conversa só marca o ponto
// de partida: abrir ou trocar de conversa nunca conta como mudança.
export const criarRastreador = () => {
  let st = null;
  return {
    reiniciar() {
      st = null;
    },
    observar(conversaId, msgs) {
      const maior = maiorId(msgs);
      if (!st || st.conversaId !== conversaId) {
        st = {
          conversaId,
          maior,
          piso: pisoInicial(msgs),
        };
        st.sig = assinatura(msgs, st.piso);
        return { mudou: false, novo: false };
      }
      const sig = assinatura(msgs, st.piso);
      const novo = maior > st.maior;
      const mudou = novo || sig !== st.sig;
      st.maior = maior;
      st.sig = sig;
      return { mudou, novo };
    },
  };
};
