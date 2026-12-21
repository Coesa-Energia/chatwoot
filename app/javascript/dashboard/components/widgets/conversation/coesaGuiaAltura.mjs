// Altura e largura da linha do guia. Escondida = altura 0, iframe continua.
import { ALTURA_INICIAL, ALTURA_MAX, ALTURA_MIN } from './coesaGuiaMensagem.mjs';

export const MIN_MENSAGENS = 200; // MIN_MESSAGES_HEIGHT do editor (só leitura)
export const MIN_CAIXA = 48; // MIN_HEIGHT do editor (só leitura)

export const estadoInicial = () => ({ visivel: false, altura: 0 });

export const aplicarResposta = (estado, resposta) => {
  if (!resposta) return estado;
  switch (resposta.tipo) {
    case 'visivel':
      return estado.visivel
        ? estado
        : { visivel: true, altura: ALTURA_INICIAL };
    case 'oculto':
      return { visivel: false, altura: 0 };
    case 'altura':
      if (resposta.altura === 0) return { visivel: false, altura: 0 };
      if (!estado.visivel) return estado;
      if (resposta.altura < ALTURA_MIN || resposta.altura > ALTURA_MAX) {
        return estado;
      }
      return { visivel: true, altura: resposta.altura };
    default:
      return estado;
  }
};

export const alturaDoGuia = estado => (estado?.visivel ? estado.altura : 0);

// Estilo do contêiner: nunca display:none, a largura fica sempre cheia.
export const estiloLinha = altura => ({
  width: '100%',
  height: `${altura}px`,
  overflow: 'hidden',
});

export const alturaContainerEditor = (container, topBanner, altura) =>
  Math.max(0, container - topBanner - altura);

// Sempre calculada com o guia fechado (sem olhar a altura atual).
export const janelaBaixa = (container, topBanner) =>
  container - topBanner - ALTURA_MAX - MIN_CAIXA < MIN_MENSAGENS;
