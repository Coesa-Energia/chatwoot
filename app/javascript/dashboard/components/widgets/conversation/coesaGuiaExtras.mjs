// Tema, teclado e rolagem da linha do guia.

export const temaEscuro = (raiz, prefereEscuro = false) => {
  const c = raiz?.classList;
  if (c?.contains('dark')) return true;
  if (c?.contains('light')) return false;
  return Boolean(prefereEscuro);
};

// Enter e Espaço abrem a linha. Nunca chama focus(): o foco da caixa fica.
export const tratarTecla = ({ key, ctrlKey, altKey, metaKey, repeat } = {}) => {
  const abre =
    (key === 'Enter' || key === ' ' || key === 'Spacebar') &&
    !ctrlKey &&
    !altKey &&
    !metaKey &&
    !repeat;
  return { abrir: abre, impedirPadrao: abre, moverFoco: false };
};

// Lista que encolhe no fim continua no fim; no meio não pula.
// Mesma conta que MessagesView já fazia, agora em um lugar testável.
export const rolagemAoEncolher = ({
  scrollTop,
  scrollHeight,
  clientHeight,
  alturaAnterior,
}) => {
  const encolheu = alturaAnterior - clientHeight;
  const noFim = scrollHeight - scrollTop - clientHeight <= encolheu + 1;
  if (encolheu <= 0 || !noFim) return null;
  return scrollHeight - clientHeight;
};
