<script setup>
// COESA: linha do guia da conversa, entre a lista de mensagens e a caixa.
// O iframe fica sempre no DOM; escondida é altura 0 com a largura mantida.
// O Chatwoot só avisa a página; juntar avisos e buscar é com a página.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useEventListener } from '@vueuse/core';
import { aceitarEvento, montarMensagem } from './coesaGuiaMensagem.mjs';
import {
  alturaDoGuia,
  aplicarResposta,
  estadoInicial,
  estiloLinha,
} from './coesaGuiaAltura.mjs';
import { criarAvisador } from './coesaGuiaAviso.mjs';
import { assinatura, criarRastreador } from './coesaGuiaSinal.mjs';
import { temaEscuro } from './coesaGuiaExtras.mjs';
import { montarMensagemToken, respostaDoToken } from './coesaGuiaToken.mjs';
import CoesaGuiaTokenAPI from '../../../api/coesaGuiaToken';

const props = defineProps({
  url: { type: String, required: true },
  titulo: { type: String, required: true },
  origem: { type: String, required: true },
  conversaId: { type: Number, required: true },
  agenteId: { type: Number, required: true },
  janelaBaixa: { type: Boolean, default: false },
  caixaAberta: { type: Boolean, default: true },
  // só para medir mudanças (ids e tamanhos); nenhum texto sai do painel
  mensagens: { type: Array, default: () => [] },
  carregada: { type: Boolean, default: false },
});
const emit = defineEmits(['altura']);

const iframeRef = ref(null);
const estado = ref(estadoInicial());
const visibilidade = ref(document.visibilityState);
useEventListener(document, 'visibilitychange', () => {
  visibilidade.value = document.visibilityState;
});
const lerTema = () =>
  temaEscuro(
    document.documentElement,
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
  );
const escuro = ref(lerTema());

const altura = computed(() => alturaDoGuia(estado.value));
const estilo = computed(() => estiloLinha(altura.value));
const podeAvisar = () => visibilidade.value !== 'hidden' && props.caixaAberta;

const enviar = ({ novo }) => {
  const janela = iframeRef.value?.contentWindow;
  if (!janela) return;
  janela.postMessage(
    montarMensagem({
      conversaId: props.conversaId,
      agenteId: props.agenteId,
      novo,
      janelaBaixa: props.janelaBaixa,
      escuro: escuro.value,
    }),
    props.origem
  );
};

const enviarToken = async () => {
  const conversaId = props.conversaId;
  let resposta = null;
  try {
    const { data } = await CoesaGuiaTokenAPI.buscar(conversaId);
    resposta = respostaDoToken(data);
  } catch (erro) {
    return;
  }
  const janela = iframeRef.value?.contentWindow;
  if (!resposta || !janela || conversaId !== props.conversaId) return;
  janela.postMessage(montarMensagemToken(resposta), props.origem);
};

const avisador = criarAvisador({ enviar, podeAvisar });
const rastreador = criarRastreador();

const aoReceber = evento => {
  const resposta = aceitarEvento(evento, {
    origem: props.origem,
    janela: iframeRef.value?.contentWindow,
  });
  if (!resposta) return;
  if (resposta.tipo === 'renovar') {
    enviarToken();
    return;
  }
  if (resposta.tipo === 'contexto') {
    enviarToken();
    avisador.avisar({ novo: false });
    return;
  }
  if (!avisador.aceitaResposta()) return; // resposta de conversa antiga
  estado.value = aplicarResposta(estado.value, resposta);
};
useEventListener(window, 'message', aoReceber);

// Só ids e tamanhos: a assinatura muda quando chega mensagem ou transcrição.
const marca = computed(() =>
  props.carregada ? `${props.conversaId}:${assinatura(props.mensagens)}` : ''
);
watch(marca, () => {
  if (!props.carregada) return;
  const { mudou, novo } = rastreador.observar(
    props.conversaId,
    props.mensagens
  );
  if (mudou) avisador.avisar({ novo });
});

// Troca de conversa: a linha vai a zero na hora, o contexto novo sai em seguida.
watch(
  () => props.conversaId,
  () => {
    estado.value = estadoInicial();
    rastreador.reiniciar();
    avisador.trocarConversa();
    enviarToken();
    avisador.avisar({ novo: false });
  },
  { flush: 'sync' }
);
// Tema e janela baixa: contexto novo, sempre com novo falso.
watch(
  () => [props.janelaBaixa, escuro.value],
  () => avisador.avisar({ novo: false })
);
watch(
  () => [props.caixaAberta, visibilidade.value],
  () => avisador.voltou()
);
watch(altura, valor => emit('altura', valor), { immediate: true });

let observador = null;
onMounted(() => {
  if (props.carregada) rastreador.observar(props.conversaId, props.mensagens);
  observador = new MutationObserver(() => {
    escuro.value = lerTema();
  });
  observador.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
  enviarToken();
  avisador.avisar({ novo: false });
});
onBeforeUnmount(() => {
  observador?.disconnect();
  emit('altura', 0);
});
</script>

<template>
  <div
    class="coesa-guia-linha"
    data-testid="coesa-guia"
    :style="estilo"
    :aria-hidden="altura === 0 ? 'true' : undefined"
  >
    <iframe
      ref="iframeRef"
      :src="url"
      :title="titulo"
      class="block w-full h-full border-0"
      referrerpolicy="no-referrer"
    />
  </div>
</template>
