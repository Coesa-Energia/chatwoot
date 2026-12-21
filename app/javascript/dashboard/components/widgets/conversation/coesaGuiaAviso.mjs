// Quando avisar a página. O Chatwoot só avisa; juntar e fazer uma busca por
// vez é trabalho da página. Nada de espera, busca em andamento ou limite.
export const criarAvisador = ({ enviar, podeAvisar }) => {
  let pendente = false;
  let pendenteNovo = false;
  let avisou = false; // já mandou contexto para a conversa atual?

  return {
    // Algo mudou. Visível e aberta: manda na hora. Senão guarda um só.
    avisar({ novo = false } = {}) {
      if (podeAvisar()) {
        avisou = true;
        enviar({ novo: Boolean(novo) });
        return;
      }
      pendente = true;
      pendenteNovo = pendenteNovo || Boolean(novo);
    },
    // Aba voltou ou caixa abriu: um só aviso, com novo se alguma mudança foi.
    voltou() {
      if (!pendente || !podeAvisar()) return;
      const novo = pendenteNovo;
      pendente = false;
      pendenteNovo = false;
      avisou = true;
      enviar({ novo });
    },
    trocarConversa() {
      pendente = false;
      pendenteNovo = false;
      avisou = false;
    },
    // Resposta só vale depois de um aviso para a conversa atual.
    aceitaResposta: () => avisou,
    estado: () => ({ pendente, pendenteNovo, avisou }),
  };
};
