import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import CoesaGuiaPanel from './CoesaGuiaPanel.vue';

const tokenApi = vi.hoisted(() => ({ buscar: vi.fn() }));
vi.mock('../../../api/coesaGuiaToken', () => ({ default: tokenApi }));

const URL_GUIA = 'https://guia.exemplo.test/linha';
const ORIGEM = 'https://guia.exemplo.test';
const msg = (id, extra = {}) => ({ id, content: `segredo do cliente ${id}`, attachments: [], ...extra });
const lote = (de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => msg(de + i));

let wrapper;
let enviados;
const base = (extra = {}) => ({
  url: URL_GUIA,
  titulo: 'Guia ajustável',
  origem: ORIGEM,
  conversaId: 1001,
  agenteId: 13,
  janelaBaixa: false,
  caixaAberta: true,
  mensagens: lote(100, 130),
  carregada: true,
  ...extra,
});
const montar = (props = {}) => {
  wrapper = mount(CoesaGuiaPanel, { props: base(props), attachTo: document.body });
  const janela = wrapper.find('iframe').element.contentWindow;
  enviados = [];
  vi.spyOn(janela, 'postMessage').mockImplementation((m, alvo) => enviados.push({ m, alvo }));
  return janela;
};
const responder = (janela, data, origin = ORIGEM, source = janela) =>
  window.dispatchEvent(new MessageEvent('message', { data, origin, source }));
const altura = () => wrapper.find('div[data-testid="coesa-guia"]').element.style.height;
const ultimaAltura = () => wrapper.emitted('altura').at(-1)[0];
const setAba = visivel => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (visivel ? 'visible' : 'hidden') });
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  setAba(true);
  tokenApi.buscar.mockReset();
  tokenApi.buscar.mockRejectedValue(new Error('sem token'));
});
afterEach(() => {
  wrapper?.unmount();
  document.documentElement.className = '';
  vi.restoreAllMocks();
});

describe('CoesaGuiaPanel montado', () => {
  it('escondida: altura 0, largura mantida, iframe no DOM', async () => {
    montar();
    const linha = wrapper.find('div[data-testid="coesa-guia"]');
    expect(wrapper.find('iframe').exists()).toBe(true);
    expect(wrapper.find('iframe').attributes('src')).toBe(URL_GUIA);
    expect(linha.element.style.height).toBe('0px');
    expect(linha.element.style.width).toBe('100%');
    expect(linha.element.style.display).not.toBe('none');
    expect(ultimaAltura()).toBe(0);
  });

  it('abre: um aviso na hora, destino exato, versão dentro de data, novo falso', () => {
    const falsa = { postMessage: vi.fn() };
    vi.spyOn(HTMLIFrameElement.prototype, 'contentWindow', 'get').mockReturnValue(falsa);
    wrapper = mount(CoesaGuiaPanel, { props: base(), attachTo: document.body });
    expect(falsa.postMessage).toHaveBeenCalledTimes(1);
    const [m, alvo] = falsa.postMessage.mock.calls[0];
    expect(alvo).toBe(ORIGEM);
    expect(alvo).not.toBe('*');
    expect(m).toEqual({
      event: 'coesaGuia',
      data: { conversaId: 1001, agenteId: 13, novo: false, janelaBaixa: false, escuro: false, versao: 1 },
    });
    expect(m.versao).toBeUndefined();
  });

  it('visível, altura e oculto; resposta sem mudança não bloqueia o próximo aviso', async () => {
    const j = montar();
    responder(j, 'coesa-guia:contexto'); // a página pede contexto ao carregar
    expect(enviados).toHaveLength(1);
    expect(enviados[0].alvo).toBe(ORIGEM);
    expect(enviados[0].m).toEqual({
      event: 'coesaGuia',
      data: { conversaId: 1001, agenteId: 13, novo: false, janelaBaixa: false, escuro: false, versao: 1 },
    });
    responder(j, 'coesa-guia:visivel');
    await nextTick();
    expect(altura()).toBe('46px');
    responder(j, 'coesa-guia:altura:120');
    responder(j, 'coesa-guia:altura:120'); // sem mudança
    responder(j, 'coesa-guia:altura:120');
    await nextTick();
    expect(altura()).toBe('120px');
    await wrapper.setProps({ mensagens: [...lote(100, 130), msg(131)] });
    expect(enviados).toHaveLength(2); // na hora, sem esperar a página
    responder(j, 'coesa-guia:altura:300'); // fora do intervalo
    responder(j, 'coesa-guia:altura:43');
    await nextTick();
    expect(altura()).toBe('120px');
    responder(j, 'coesa-guia:altura:0'); // 0 vale como escondida
    await nextTick();
    expect(altura()).toBe('0px');
    expect(wrapper.find('iframe').exists()).toBe(true);
    responder(j, 'coesa-guia:visivel');
    responder(j, 'coesa-guia:oculto');
    await nextTick();
    expect(altura()).toBe('0px');
  });

  it('origem ou janela errada é ignorada', async () => {
    const j = montar();
    responder(j, 'coesa-guia:contexto');
    enviados.length = 0;
    responder(j, 'coesa-guia:visivel', 'https://outro.exemplo.test');
    responder(j, 'coesa-guia:visivel', ORIGEM, window);
    await nextTick();
    expect(altura()).toBe('0px');
    expect(enviados).toHaveLength(0);
  });

  it('três mensagens seguidas mandam três avisos, novo verdadeiro, sem texto', async () => {
    const j = montar();
    responder(j, 'coesa-guia:contexto');
    enviados.length = 0;
    let lista = lote(100, 130);
    for (const id of [131, 132, 133]) {
      lista = [...lista, msg(id)];
      await wrapper.setProps({ mensagens: lista });
    }
    expect(enviados).toHaveLength(3);
    expect(enviados.every(e => e.m.data.novo === true)).toBe(true);
    expect(JSON.stringify(enviados)).not.toContain('segredo');
  });

  it('carregar antigas não manda nada', async () => {
    const j = montar();
    responder(j, 'coesa-guia:contexto');
    enviados.length = 0;
    await wrapper.setProps({ mensagens: [...lote(40, 99), ...lote(100, 130)] });
    expect(enviados).toHaveLength(0);
  });

  it('transcrição tardia manda um aviso com novo falso', async () => {
    const audio = vazio => msg(130, { attachments: [{ id: 9, transcribed_text: vazio ? '' : 'quero a segunda via' }] });
    const j = montar({ mensagens: [...lote(100, 129), audio(true)] });
    responder(j, 'coesa-guia:contexto');
    enviados.length = 0;
    await wrapper.setProps({ mensagens: [...lote(100, 129), audio(false)] });
    expect(enviados).toHaveLength(1);
    expect(enviados[0].m.data.novo).toBe(false);
    expect(JSON.stringify(enviados)).not.toContain('segunda via');
  });

  it('aba oculta e caixa recolhida: nada; ao voltar, um só com novo', async () => {
    const j = montar();
    responder(j, 'coesa-guia:contexto');
    enviados.length = 0;
    setAba(false);
    await nextTick();
    await wrapper.setProps({ mensagens: [...lote(100, 130), msg(131)] });
    await wrapper.setProps({ mensagens: [...lote(100, 130), msg(131), msg(132)] });
    expect(enviados).toHaveLength(0);
    setAba(true);
    await vi.waitFor(() => expect(enviados).toHaveLength(1));
    expect(enviados[0].m.data.novo).toBe(true);
    // caixa recolhida
    await wrapper.setProps({ caixaAberta: false });
    await wrapper.setProps({ janelaBaixa: true });
    expect(enviados).toHaveLength(1);
    await wrapper.setProps({ caixaAberta: true });
    expect(enviados).toHaveLength(2);
    expect(enviados[1].m.data).toMatchObject({ novo: false, janelaBaixa: true });
  });

  it('tema e janela baixa mandam contexto com novo falso', async () => {
    const j = montar();
    responder(j, 'coesa-guia:contexto');
    enviados.length = 0;
    document.documentElement.classList.add('dark');
    await new Promise(r => setTimeout(r, 20));
    await nextTick();
    expect(enviados).toHaveLength(1);
    expect(enviados[0].m.data).toMatchObject({ escuro: true, novo: false });
    await wrapper.setProps({ janelaBaixa: true });
    expect(enviados).toHaveLength(2);
    expect(enviados[1].m.data).toMatchObject({ janelaBaixa: true, novo: false, escuro: true });
  });

  it('troca de conversa A, B, A: zero na hora, contexto novo, novo falso', async () => {
    const j = montar();
    responder(j, 'coesa-guia:contexto');
    responder(j, 'coesa-guia:visivel');
    responder(j, 'coesa-guia:altura:100');
    await nextTick();
    expect(altura()).toBe('100px');
    enviados.length = 0;
    await wrapper.setProps({ conversaId: 2002, mensagens: lote(500, 520) });
    expect(altura()).toBe('0px');
    expect(ultimaAltura()).toBe(0);
    expect(enviados).toHaveLength(1); // só o contexto novo, sem novo
    expect(enviados[0].m.data).toMatchObject({ conversaId: 2002, novo: false });
    responder(j, 'coesa-guia:visivel');
    await nextTick();
    expect(altura()).toBe('46px');
    await wrapper.setProps({ conversaId: 1001, mensagens: [...lote(100, 130), msg(131), msg(132)] });
    expect(altura()).toBe('0px');
    expect(enviados).toHaveLength(2);
    expect(enviados[1].m.data).toMatchObject({ conversaId: 1001, novo: false });
    // mensagens que chegaram em A enquanto estava fora não contam como novas
    expect(JSON.stringify(enviados)).not.toContain('"novo":true');
  });

  it('com a caixa recolhida na troca, a resposta antiga é descartada', async () => {
    const j = montar();
    responder(j, 'coesa-guia:contexto');
    responder(j, 'coesa-guia:visivel');
    await wrapper.setProps({ caixaAberta: false });
    await wrapper.setProps({ conversaId: 2002, mensagens: lote(500, 520) });
    responder(j, 'coesa-guia:visivel'); // resposta de A chegando tarde
    responder(j, 'coesa-guia:altura:200');
    await nextTick();
    expect(altura()).toBe('0px');
  });
});

describe('CoesaGuiaPanel entrega o token do guia', () => {
  const RESPOSTA = { data: { token: 'v1.carga.assinatura', expires_at: 1800000300 } };
  const tokens = () => enviados.filter(e => e.m.type === 'coesa-guia-token');

  it('manda o token só à origem do guia ao carregar, sem asterisco', async () => {
    tokenApi.buscar.mockResolvedValue(RESPOSTA);
    montar();
    await flushPromises();
    expect(tokenApi.buscar).toHaveBeenCalledWith(1001);
    expect(tokens()).toHaveLength(1);
    expect(tokens()[0].alvo).toBe(ORIGEM);
    expect(tokens()[0].m).toEqual({ type: 'coesa-guia-token', token: 'v1.carga.assinatura', exp: 1800000300 });
    expect(enviados.every(e => e.alvo !== '*')).toBe(true);
  });

  it('pedido de renovação da página manda um token novo', async () => {
    tokenApi.buscar.mockResolvedValue(RESPOSTA);
    const j = montar();
    await flushPromises();
    responder(j, { type: 'coesa-guia-renovar' });
    await flushPromises();
    expect(tokenApi.buscar).toHaveBeenCalledTimes(2);
    expect(tokens()).toHaveLength(2);
  });

  it('pedido de renovação de origem ou janela errada é ignorado', async () => {
    tokenApi.buscar.mockResolvedValue(RESPOSTA);
    const j = montar();
    await flushPromises();
    responder(j, { type: 'coesa-guia-renovar' }, 'https://outro.exemplo.test');
    responder(j, { type: 'coesa-guia-renovar' }, ORIGEM, window);
    await flushPromises();
    expect(tokenApi.buscar).toHaveBeenCalledTimes(1);
  });

  it('a página avisando que carregou também recebe o token', async () => {
    tokenApi.buscar.mockResolvedValue(RESPOSTA);
    const j = montar();
    await flushPromises();
    responder(j, 'coesa-guia:contexto');
    await flushPromises();
    expect(tokenApi.buscar).toHaveBeenCalledTimes(2);
  });

  it('trocar de conversa pede token da conversa nova', async () => {
    tokenApi.buscar.mockResolvedValue(RESPOSTA);
    montar();
    await flushPromises();
    await wrapper.setProps({ conversaId: 1002 });
    await flushPromises();
    expect(tokenApi.buscar).toHaveBeenLastCalledWith(1002);
    expect(tokens()).toHaveLength(2);
  });

  it('token que chega depois da troca de conversa é descartado', async () => {
    let liberar;
    tokenApi.buscar.mockReturnValueOnce(new Promise(resolve => { liberar = resolve; }));
    tokenApi.buscar.mockResolvedValue(RESPOSTA);
    montar();
    await wrapper.setProps({ conversaId: 1002 });
    await flushPromises();
    expect(tokens()).toHaveLength(1);
    liberar({ data: { token: 'v1.antigo.assinatura', expires_at: 1800000200 } });
    await flushPromises();
    expect(tokens()).toHaveLength(1);
    expect(JSON.stringify(enviados)).not.toContain('antigo');
  });

  it('falha da API não derruba o painel nem manda token', async () => {
    montar();
    await flushPromises();
    expect(tokens()).toHaveLength(0);
    expect(wrapper.find('iframe').exists()).toBe(true);
  });

  it('resposta sem token válido não é enviada', async () => {
    tokenApi.buscar.mockResolvedValue({ data: { token: '', expires_at: 1 } });
    montar();
    await flushPromises();
    tokenApi.buscar.mockResolvedValue({ data: { token: 'v1.a.b' } });
    await wrapper.setProps({ conversaId: 1003 });
    await flushPromises();
    expect(tokens()).toHaveLength(0);
  });
});
