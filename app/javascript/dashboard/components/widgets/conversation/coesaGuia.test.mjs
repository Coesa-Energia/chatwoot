import { it as test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  montarMensagem,
  lerMensagemChatwoot,
  lerResposta,
  aceitarEvento,
} from './coesaGuiaMensagem.mjs';
import {
  estadoInicial,
  aplicarResposta,
  alturaDoGuia,
  estiloLinha,
  alturaContainerEditor,
  janelaBaixa,
  MIN_MENSAGENS,
  MIN_CAIXA,
} from './coesaGuiaAltura.mjs';
import { criarAvisador } from './coesaGuiaAviso.mjs';
import { montarMensagemToken, respostaDoToken } from './coesaGuiaToken.mjs';
import {
  criarRastreador,
  assinatura,
  JANELA,
} from './coesaGuiaSinal.mjs';
import {
  temaEscuro,
  tratarTecla,
  rolagemAoEncolher,
} from './coesaGuiaExtras.mjs';
import { separarApps } from './coesaGuiaApp.mjs';

const URL_GUIA = 'https://guia.exemplo.test/linha';
const ORIGEM = 'https://guia.exemplo.test';
const lerFonte = f => readFileSync(new URL(f, import.meta.url), 'utf8');

// relógio falso
const relogio = () => {
  let t = 0;
  let id = 0;
  const fila = new Map();
  return {
    setTimer: (fn, ms) => {
      id += 1;
      fila.set(id, { fn, em: t + ms });
      return id;
    },
    clearTimer: i => fila.delete(i),
    avancar(ms) {
      const alvo = t + ms;
      for (;;) {
        const prox = [...fila.entries()]
          .filter(([, v]) => v.em <= alvo)
          .sort((a, b) => a[1].em - b[1].em)[0];
        if (!prox) break;
        fila.delete(prox[0]);
        t = prox[1].em;
        prox[1].fn();
      }
      t = alvo;
    },
  };
};

// ---------- dois pontos novos ----------
test('versao só vale dentro de data', () => {
  const ok = montarMensagem({
    conversaId: 1001,
    agenteId: 13,
    novo: false,
    janelaBaixa: false,
    escuro: false,
  });
  assert.deepEqual(ok, {
    event: 'coesaGuia',
    data: {
      conversaId: 1001,
      agenteId: 13,
      novo: false,
      janelaBaixa: false,
      escuro: false,
      versao: 1,
    },
  });
  assert.ok(lerMensagemChatwoot(ok));
  const fora = { event: 'coesaGuia', versao: 1, data: { ...ok.data } };
  delete fora.data.versao;
  assert.equal(lerMensagemChatwoot(fora), null);
  assert.equal(
    lerMensagemChatwoot({ ...ok, data: { ...ok.data, versao: 2 } }),
    null
  );
  assert.equal(
    lerMensagemChatwoot({ ...ok, data: { ...ok.data, versao: '1' } }),
    null
  );
});

test('escondida: altura zero, largura mantida, iframe no DOM', () => {
  const e = estadoInicial();
  assert.equal(alturaDoGuia(e), 0);
  assert.deepEqual(estiloLinha(0), {
    width: '100%',
    height: '0px',
    overflow: 'hidden',
  });
  const oculto = aplicarResposta(
    aplicarResposta(e, { tipo: 'visivel' }),
    { tipo: 'oculto' }
  );
  assert.equal(alturaDoGuia(oculto), 0);
  const fonte = lerFonte('./CoesaGuiaPanel.vue');
  const iframe = fonte.match(/<iframe[\s\S]*?\/>/)[0];
  assert.doesNotMatch(iframe, /v-if|v-show/);
  assert.doesNotMatch(fonte, /display\s*:\s*none|\bhidden\b['"]?\s*[,}]/);
  assert.match(fonte, /<iframe/);
  assert.equal(estiloLinha(0).width, '100%');
});

// ---------- nove testes da linha ----------
test('1 origem, janela e altura inválidas são ignoradas', () => {
  const janela = {};
  const ev = (o, s, d) => ({ origin: o, source: s, data: d });
  assert.deepEqual(
    aceitarEvento(ev(ORIGEM, janela, 'coesa-guia:altura:120'), {
      origem: ORIGEM,
      janela,
    }),
    { tipo: 'altura', altura: 120 }
  );
  const alvo = { origem: ORIGEM, janela };
  assert.equal(aceitarEvento(ev('https://x.test', janela, 'coesa-guia:visivel'), alvo), null);
  assert.equal(aceitarEvento(ev(ORIGEM, {}, 'coesa-guia:visivel'), alvo), null);
  assert.equal(aceitarEvento(ev(ORIGEM, janela, { a: 1 }), alvo), null);
  for (const t of [
    'coesa-guia:altura:43',
    'coesa-guia:altura:261',
    'coesa-guia:altura:00',
    'coesa-guia:altura:-5',
    'coesa-guia:altura:100.5',
    'coesa-guia:altura:abc',
    'coesa-guia:altura:',
    'coesa-guia:altura:99999',
    'coesa-guia:outra',
  ]) {
    assert.equal(lerResposta(t), null, t);
  }
  assert.deepEqual(lerResposta('coesa-guia:altura:0'), { tipo: 'altura', altura: 0 });
  assert.equal(lerResposta('coesa-guia:altura:44').altura, 44);
  assert.equal(lerResposta('coesa-guia:altura:260').altura, 260);
  // destino nunca "*"
  assert.doesNotMatch(lerFonte('./CoesaGuiaPanel.vue'), /postMessage\([^)]*['"]\*['"]/);
  // nenhum texto de cliente atravessa: só campos conhecidos
  const m = montarMensagem({ conversaId: 1001, agenteId: 13, texto: 'oi', content: 'x' });
  assert.deepEqual(Object.keys(m.data).sort(), [
    'agenteId', 'conversaId', 'escuro', 'janelaBaixa', 'novo', 'versao',
  ]);
});

test('2 caixa recolhida e aba oculta: nenhum aviso; ao voltar, um só', () => {
  let aberta = false;
  let aba = true;
  const enviados = [];
  const a = criarAvisador({ enviar: x => enviados.push(x), podeAvisar: () => aberta && aba });
  a.avisar({ novo: false });
  a.avisar({ novo: true });
  a.avisar({ novo: false });
  assert.equal(enviados.length, 0);
  aberta = true;
  aba = false;
  a.voltou();
  assert.equal(enviados.length, 0);
  aba = true;
  a.voltou();
  a.voltou();
  assert.deepEqual(enviados, [{ novo: true }]); // uma das mudanças era mensagem nova
  // só mudanças que não são mensagem: novo falso
  aba = false;
  a.avisar({ novo: false });
  aba = true;
  a.voltou();
  assert.deepEqual(enviados, [{ novo: true }, { novo: false }]);
});

test('3 três mensagens seguidas mandam três avisos, sem texto', () => {
  const enviados = [];
  const a = criarAvisador({ enviar: x => enviados.push(x), podeAvisar: () => true });
  a.avisar({ novo: true });
  a.avisar({ novo: true });
  a.avisar({ novo: true });
  assert.equal(enviados.length, 3);
  assert.ok(enviados.every(e => e.novo === true));
  const fonte = lerFonte('./coesaGuiaAviso.mjs') + lerFonte('./CoesaGuiaPanel.vue');
  assert.doesNotMatch(fonte, /setTimeout|setTimer|15000|LIMITE_BUSCA|emBusca|criarAgendador/);
});

test('4 lista no fim continua no fim; no meio não pula', () => {
  // no fim: 300px de altura viram 200, rolagem ficava no fim
  assert.equal(
    rolagemAoEncolher({ scrollTop: 700, scrollHeight: 1000, clientHeight: 200, alturaAnterior: 300 }),
    800
  );
  // no meio: não mexe
  assert.equal(
    rolagemAoEncolher({ scrollTop: 300, scrollHeight: 1000, clientHeight: 200, alturaAnterior: 300 }),
    null
  );
  // crescendo: o navegador ajusta
  assert.equal(
    rolagemAoEncolher({ scrollTop: 700, scrollHeight: 1000, clientHeight: 300, alturaAnterior: 200 }),
    null
  );
  // igual à conta original do MessagesView
  const original = (scrollTop, scrollHeight, clientHeight, antes) => {
    const shrink = antes - clientHeight;
    const wasAtEnd = scrollHeight - scrollTop - clientHeight <= shrink + 1;
    if (shrink <= 0 || !wasAtEnd) return null;
    return scrollHeight - clientHeight;
  };
  for (let i = 0; i < 2000; i += 1) {
    const sh = 200 + ((i * 37) % 3000);
    const ch = 100 + ((i * 53) % 400);
    const st = (i * 91) % Math.max(1, sh - ch);
    const antes = 100 + ((i * 17) % 500);
    assert.equal(
      rolagemAoEncolher({ scrollTop: st, scrollHeight: sh, clientHeight: ch, alturaAnterior: antes }),
      original(st, sh, ch, antes)
    );
  }
});

test('5 caixa ampliada com janela baixa deixa o enviar alcançável', () => {
  // mesma conta de sizeBounds do ResizableEditorWrapper (só leitura)
  const maxCaixa = (h, s) => Math.max(MIN_CAIXA, h - MIN_MENSAGENS - s);
  const SURROUNDING = 80; // barra de ferramentas + rodapé da caixa, inventado
  let baixas = 0;
  for (let container = 330; container <= 900; container += 5) {
    const banner = 0;
    const baixa = janelaBaixa(container, banner);
    // janela baixa: o guia fica na linha fechada
    const guia = baixa ? 46 : 260;
    const h = alturaContainerEditor(container, banner, guia);
    const editor = maxCaixa(h, SURROUNDING);
    if (baixa) {
      baixas += 1;
      // guia + resto da caixa + caixa ampliada cabem na janela
      assert.ok(guia + SURROUNDING + editor <= container, `container ${container}`);
    }
    assert.ok(h >= 0);
  }
  assert.ok(baixas > 0);
  // limites exatos da regra
  assert.equal(janelaBaixa(508, 0), false); // 508-260-48 = 200
  assert.equal(janelaBaixa(507, 0), true);
  assert.equal(janelaBaixa(560, 0), false); // 560 não é "janela baixa"
  assert.equal(janelaBaixa(560, 60), true);
  // independe da altura atual do guia: a função nem a recebe
  assert.equal(janelaBaixa.length, 2);
  assert.equal(alturaContainerEditor(100, 200, 50), 0);
  assert.equal(alturaContainerEditor(700, 20, 46), 634);
});

test('6 troca de conversa A, B, A descarta resposta antiga', () => {
  let aberta = false;
  const enviados = [];
  const a = criarAvisador({ enviar: x => enviados.push(x), podeAvisar: () => aberta });
  a.trocarConversa(); // A
  assert.equal(a.aceitaResposta(), false); // nada avisado ainda
  aberta = true;
  a.avisar({ novo: false });
  assert.equal(a.aceitaResposta(), true);
  a.trocarConversa(); // B
  assert.equal(a.aceitaResposta(), false); // resposta de A descartada
  a.avisar({ novo: false });
  assert.equal(a.aceitaResposta(), true);
  a.trocarConversa(); // A de novo
  assert.equal(a.aceitaResposta(), false);
  assert.equal(enviados.length, 2);
});

test('7 Enter e Espaço abrem a linha e o foco não é roubado', () => {
  for (const key of ['Enter', ' ']) {
    assert.deepEqual(tratarTecla({ key }), { abrir: true, impedirPadrao: true, moverFoco: false });
  }
  for (const k of [{ key: 'a' }, { key: 'Tab' }, { key: 'Enter', ctrlKey: true }, { key: ' ', repeat: true }]) {
    assert.equal(tratarTecla(k).abrir, false);
  }
  assert.doesNotMatch(lerFonte('./CoesaGuiaPanel.vue'), /\.focus\(|autofocus/);
});

test('8 tema claro e escuro', () => {
  const raiz = c => ({ classList: { contains: x => c.includes(x) } });
  assert.equal(temaEscuro(raiz(['dark'])), true);
  assert.equal(temaEscuro(raiz(['light']), true), false);
  assert.equal(temaEscuro(raiz([]), true), true);
  assert.equal(temaEscuro(raiz([]), false), false);
  assert.equal(montarMensagem({ conversaId: 1, agenteId: 2, escuro: true }).data.escuro, true);
  assert.equal(montarMensagem({ conversaId: 1, agenteId: 2, escuro: false }).data.escuro, false);
});

test('9 modo sombra é do servidor: oculto deixa a altura zero', () => {
  const visivel = aplicarResposta(estadoInicial(), { tipo: 'visivel' });
  assert.equal(alturaDoGuia(visivel), 46);
  const oculto = aplicarResposta(visivel, lerResposta('coesa-guia:oculto'));
  assert.equal(alturaDoGuia(oculto), 0);
  const zero = aplicarResposta(aplicarResposta(oculto, { tipo: 'visivel' }), lerResposta('coesa-guia:altura:0'));
  assert.equal(alturaDoGuia(zero), 0);
  assert.equal(estiloLinha(alturaDoGuia(zero)).width, '100%');
  // sombra e content[0].modo não existem mais
  for (const f of ['./CoesaGuiaPanel.vue', './MessagesView.vue', './ConversationBox.vue', './coesaGuiaApp.mjs']) {
    assert.doesNotMatch(lerFonte(f), /sombra|modoSombra|\.modo\b/i, f);
  }
});

// ---------- escolha do app, dono e tela de hoje ----------
const chat = (extra = {}) => ({ id: 1001, inbox_id: 5, meta: { assignee: { id: 13 } }, ...extra });
const guiaApp = (extra = {}) => ({ id: 9, title: 'Guia ajustável', inbox_ids: [], content: [{ url: URL_GUIA, guia_linha: true, guia_agentes: 'responsavel' }], ...extra });

test('guia: configuração, url, caixa e dono', () => {
  const ok = separarApps({ apps: [guiaApp()], chat: chat(), currentUserId: 13 });
  assert.equal(ok.guia.url, URL_GUIA);
  assert.equal(ok.guia.origem, ORIGEM);
  assert.deepEqual(ok.outros, []);
  assert.ok(separarApps({ apps: [guiaApp({ inbox_ids: [5, 6] })], chat: chat(), currentUserId: 13 }).guia);
  for (const app of [
    guiaApp({ content: [{ url: URL_GUIA }] }),
    guiaApp({ content: [{}] }),
    guiaApp({ content: [] }),
    guiaApp({ content: [{ url: 'javascript:alert(1)', guia_linha: true }] }),
    guiaApp({ inbox_ids: [7] }),
  ]) {
    assert.equal(separarApps({ apps: [app], chat: chat(), currentUserId: 13 }).guia, null);
  }
  assert.equal(ok.guia.titulo, 'Guia ajustável');
});

test('administrador vê qualquer conversa; agente segue regra configurada', () => {
  const apps = [guiaApp()];
  assert.ok(separarApps({ apps, chat: chat(), currentUserId: 14, currentRole: 'administrator' }).guia);
  assert.ok(separarApps({ apps, chat: { ...chat(), meta: {} }, currentUserId: 14, currentRole: 'administrator' }).guia);
  assert.equal(separarApps({ apps, chat: chat(), currentUserId: 14, currentRole: 'agent' }).guia, null);
  assert.equal(separarApps({ apps, chat: chat(), currentUserId: 14, currentRole: undefined }).guia, null);
  const ocultos = [guiaApp({ content: [{ url: URL_GUIA, guia_linha: true, guia_agentes: 'oculto' }] })];
  assert.equal(separarApps({ apps: ocultos, chat: chat(), currentUserId: 13, currentRole: 'agent' }).guia, null);
  assert.ok(separarApps({ apps: ocultos, chat: chat(), currentUserId: 14, currentRole: 'administrator' }).guia);
  assert.equal(separarApps({ apps: [guiaApp({ inbox_ids: [5] })], chat: { ...chat(), inbox_id: 7 }, currentUserId: 14, currentRole: 'administrator' }).guia, null);
});

test('5 o guia nunca entra no menu; só o dono vê a linha', () => {
  const outro = { id: 1, title: 'CRM', inbox_ids: [], content: [{ url: 'https://crm.exemplo.test' }] };
  const apps = [outro, guiaApp()];
  const casos = [
    [chat(), 13, true],
    [chat(), 14, false], // outro agente
    [{ ...chat(), meta: {} }, 13, false], // sem responsável
    [chat(), undefined, false],
    [{ ...chat(), meta: { assignee: { id: 13 }, assignee_type: 'User' } }, 13, true],
    [{ ...chat(), meta: { assignee: { id: 13 }, assignee_type: 'Team' } }, 13, false],
    [{ ...chat(), meta: { assignee: { id: 13 }, assignee_type: 'AgentBot' } }, 13, false],
    [{ ...chat(), meta: { assignee: { id: 13 }, assignee_type: null } }, 13, true],
  ];
  for (const [c, user, ve] of casos) {
    const r = separarApps({ apps, chat: c, currentUserId: user });
    assert.equal(Boolean(r.guia), ve);
    assert.deepEqual(r.outros.map(a => a.id), [1]); // nunca no menu
  }
  // mesmo com URL inválida o app marcado como guia fica fora do menu
  assert.deepEqual(
    separarApps({ apps: [outro, guiaApp({ content: [{ guia_linha: true }] })], chat: chat(), currentUserId: 13 }).outros.map(a => a.id),
    [1]
  );
});

test('sem o app do guia na caixa a tela fica igual à de hoje', () => {
  const hoje = (apps, inboxId) =>
    apps.filter(app => !app.inbox_ids?.length || app.inbox_ids.includes(inboxId));
  const outros = [
    { id: 1, title: 'CRM', inbox_ids: [], content: [{ url: 'https://crm.exemplo.test' }] },
    { id: 2, title: 'Faturas', inbox_ids: [5], content: [{ url: 'https://f.exemplo.test' }] },
    { id: 3, title: 'Outra caixa', inbox_ids: [8], content: [{ url: 'https://o.exemplo.test' }] },
  ];
  const casos = [
    { apps: outros, chat: chat(), user: 13 },
    { apps: outros, chat: chat(), user: 14 },
    { apps: [...outros, guiaApp({ inbox_ids: [8] })], chat: chat(), user: 13 }, // guia de outra caixa
    { apps: [], chat: chat(), user: 13 },
  ];
  for (const c of casos) {
    const r = separarApps({ apps: c.apps, chat: c.chat, currentUserId: c.user });
    assert.equal(r.guia, null);
    assert.deepEqual(r.outros, hoje(outros.filter(o => c.apps.includes(o)), c.chat.inbox_id));
  }
  assert.equal(alturaContainerEditor(700, 20, 0), Math.max(0, 700 - 20));
  const mv = lerFonte('./MessagesView.vue');
  assert.match(mv, /v-if="guiaApp && guiaAgenteId"/);
  assert.match(mv, /const alturaGuia = ref\(0\)/);
});

// ---------- sinal: novo, antigas, transcrição ----------
const msg = (id, extra = {}) => ({ id, content: `texto secreto ${id}`, attachments: [], ...extra });
const lote = (de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => msg(de + i));

test('1 novo só quando o maior id sobe na mesma conversa', () => {
  const r = criarRastreador();
  const base = lote(100, 130);
  assert.deepEqual(r.observar(1001, base), { mudou: false, novo: false }); // abrir
  assert.deepEqual(r.observar(1001, [...base, msg(131)]), { mudou: true, novo: true });
  assert.deepEqual(r.observar(1001, [...base, msg(131)]), { mudou: false, novo: false });
  // trocar de conversa: novo falso mesmo com ids maiores
  assert.deepEqual(r.observar(2002, lote(500, 520)), { mudou: false, novo: false });
  // voltar para A (A, B, A): recomeça sem novo
  assert.deepEqual(r.observar(1001, [...base, msg(131), msg(132)]), { mudou: false, novo: false });
});

test('2 carregar antigas não muda a assinatura nem avisa', () => {
  const r = criarRastreador();
  const base = lote(100, 130);
  r.observar(1001, base);
  const comAntigas = [...lote(40, 99), ...base];
  assert.deepEqual(r.observar(1001, comAntigas), { mudou: false, novo: false });
  // com menos de 20 mensagens abertas, antigas também ficam de fora
  const r2 = criarRastreador();
  r2.observar(7, lote(100, 105));
  assert.deepEqual(r2.observar(7, [...lote(50, 99), ...lote(100, 105)]), { mudou: false, novo: false });
  assert.equal(JANELA, 20);
});

test('2 transcrição tardia muda a assinatura com novo falso, sem texto', () => {
  const r = criarRastreador();
  const audio = msg(130, { attachments: [{ id: 9, file_type: 'audio', transcribed_text: '' }] });
  const base = [...lote(100, 129), audio];
  r.observar(1001, base);
  const depois = [...lote(100, 129), msg(130, { attachments: [{ id: 9, file_type: 'audio', transcribed_text: 'olá, quero a segunda via' }] })];
  assert.deepEqual(r.observar(1001, depois), { mudou: true, novo: false });
  assert.deepEqual(r.observar(1001, depois), { mudou: false, novo: false });
  const sig = assinatura(depois, 100);
  assert.doesNotMatch(sig, /olá|segunda|secreto/);
  assert.match(sig, /130\.9:24/);
});

test('4 sem sombra nem modo: fontes limpas', () => {
  assert.doesNotMatch(lerFonte('./coesaGuiaApp.mjs'), /modo/i);
});


test('renovação pedida pela página é lida como objeto, texto solto não vale', () => {
  assert.deepEqual(lerResposta({ type: 'coesa-guia-renovar' }), { tipo: 'renovar' });
  assert.equal(lerResposta('coesa-guia-renovar'), null);
  assert.equal(lerResposta({ type: 'outra-coisa' }), null);
  assert.equal(lerResposta({ type: 'coesa-guia-token', token: 'x' }), null);
});

test('mensagem do token leva só tipo, token e validade', () => {
  assert.deepEqual(montarMensagemToken({ token: 'v1.a.b', expiraEm: 10 }), { type: 'coesa-guia-token', token: 'v1.a.b', exp: 10 });
});

test('resposta da API do token: só vale com texto e validade inteira', () => {
  assert.deepEqual(respostaDoToken({ token: 'v1.a.b', expires_at: 10 }), { token: 'v1.a.b', expiraEm: 10 });
  assert.equal(respostaDoToken(null), null);
  assert.equal(respostaDoToken({ token: '', expires_at: 10 }), null);
  assert.equal(respostaDoToken({ token: 'v1.a.b' }), null);
  assert.equal(respostaDoToken({ token: 'v1.a.b', expires_at: '10' }), null);
});
