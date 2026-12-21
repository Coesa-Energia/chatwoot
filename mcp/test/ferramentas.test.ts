import assert from "node:assert/strict"
import { test } from "node:test"
import { Client, InMemoryTransport } from "@modelcontextprotocol/client"
import { criarChatwoot } from "../src/chatwoot.ts"
import { criarContexto } from "../src/contexto.ts"
import { inicioDoDia } from "../src/ferramentas.ts"
import { criarServidor } from "../src/servidor.ts"

interface Chamada {
  metodo: string
  caminho: string
  consulta: URLSearchParams
  corpo: any
}

/** Um Chatwoot de mentira: responde pelo "MÉTODO /caminho" (sem o prefixo da conta) e guarda o que foi chamado. */
const LEITURA = ["conversations:read", "contacts:read", "reports:read", "knowledge_base:read", "workspace:read"]
const ESCRITA = [...LEITURA, "conversations:write", "contacts:write"]
const ENVIO = [...LEITURA, "messages:send"]

interface Cenario {
  /** Permissões da chave de API. Sem isso (e sem legado), a chave só lê. */
  escopos?: string[]
  /** Chatwoot sem chaves de API: token do perfil, com as travas do servidor MCP. */
  legado?: { escrita?: boolean; envio?: boolean }
}

async function montar(rotasDoTeste: Record<string, unknown | ((c: Chamada) => unknown)>, cenario: Cenario = {}) {
  const chamadas: Chamada[] = []
  const identidade: Record<string, unknown> = cenario.legado
    ? { "GET /api/v1/profile": { id: 1, name: "Daniel", accounts: [{ id: 7, name: "Coesa", role: "administrator", permissions: ["administrator"] }] } }
    : {
        "GET /api_keys/current": {
          api_key: { name: "Chave de teste", expires_at: null },
          scopes: cenario.escopos ?? LEITURA,
          user: { id: 1, name: "Daniel", role: "administrator", permissions: ["administrator"] },
          account: { id: 7, name: "Coesa" },
          inboxes: [{ id: 20, name: "Vendas", channel_type: "Channel::Whatsapp", phone_number: "+5531900000000" }],
        },
      }
  const rotas = { ...identidade, ...rotasDoTeste }
  const buscar = (async (endereco: string | URL | Request, init?: RequestInit) => {
    const u = new URL(String(endereco))
    const caminho = u.pathname.replace(/^\/api\/v[12]\/accounts\/7/, "")
    const chamada = { metodo: init?.method ?? "GET", caminho, consulta: u.searchParams, corpo: init?.body ? JSON.parse(String(init.body)) : undefined }
    chamadas.push(chamada)
    assert.equal((init?.headers as Record<string, string>).api_access_token, "token-de-teste")
    const rota = rotas[`${chamada.metodo} ${caminho}`]
    if (rota === undefined) return new Response(JSON.stringify({ error: "Resource could not be found" }), { status: 404 })
    const r = typeof rota === "function" ? (rota as (c: Chamada) => unknown)(chamada) : rota
    return r instanceof Response ? r : new Response(JSON.stringify(r), { status: 200 })
  }) as typeof fetch
  const ctx = criarContexto(criarChatwoot({ url: "https://chat.exemplo.test", conta: 7, token: "token-de-teste" }, buscar), { fuso: "America/Sao_Paulo", escrita: !!cenario.legado?.escrita, envio: !!cenario.legado?.envio })
  const [doCliente, doServidor] = InMemoryTransport.createLinkedPair()
  await (await criarServidor(ctx)).connect(doServidor)
  const cliente = new Client({ name: "teste", version: "1.0.0" })
  await cliente.connect(doCliente)
  const chamar = async (nome: string, argumentos: Record<string, unknown> = {}) => {
    const r: any = await cliente.callTool({ name: nome, arguments: argumentos })
    const texto: string = r.content[0].text
    let dados: any = null
    try {
      dados = r.isError ? null : JSON.parse(texto)
    } catch {
      /* api_chamar devolve texto cortado quando a resposta é grande */
    }
    return { erro: !!r.isError, texto, dados }
  }
  const nomes = async () => (await cliente.listTools()).tools.map((t) => t.name)
  return { cliente, chamar, chamadas, nomes, enviadas: () => chamadas.filter((c) => c.metodo !== "GET") }
}

const CAIXAS = { payload: [{ id: 20, name: "Vendas", channel_type: "Channel::Whatsapp", phone_number: "+5531900000000", hmac_token: "SEGREDO-DA-CAIXA" }] }
const conversa = (extra: Record<string, unknown> = {}) => ({
  id: 60,
  inbox_id: 20,
  status: "open",
  can_reply: true,
  labels: ["lead-quente"],
  meta: { sender: { id: 5, name: "Ana Souza", phone_number: "+5531999990000" }, assignee: { id: 9, name: "Lucas" }, assignee_type: "User" },
  ...extra,
})
const TEMPLATES = {
  payload: [
    { name: "retomar_contato", language: "pt_BR", status: "APPROVED", category: "UTILITY", components: [{ type: "BODY", text: "Olá {{1}}, sua fatura vence em {{2}}." }] },
    { name: "reprovado", language: "pt_BR", status: "REJECTED", category: "MARKETING", components: [{ type: "BODY", text: "x" }] },
  ],
}

const DE_LEITURA = ["visao_geral", "listar_conversas", "ver_conversa", "buscar", "ver_contato", "relatorio", "listar_templates", "respostas_prontas"]
const DA_API = ["api_rotas", "api_chamar"]

test("as ferramentas seguem as permissões da chave de API", async () => {
  const nomes = async (c: Cenario) => (await montar({}, c)).nomes()
  assert.deepEqual(await nomes({}), [...DE_LEITURA, ...DA_API])
  assert.deepEqual(await nomes({ escopos: ESCRITA }), [...DE_LEITURA, "adicionar_nota", "atualizar_conversa", "atualizar_contato", ...DA_API])
  assert.deepEqual(await nomes({ escopos: ENVIO }), [...DE_LEITURA, "enviar_mensagem", "enviar_template", ...DA_API])
  assert.deepEqual(await nomes({ escopos: ["reports:read"] }), ["visao_geral", "relatorio", ...DA_API], "chave só de relatórios nem vê as ferramentas de conversa")
  assert.deepEqual(await nomes({ escopos: ["conversations:write"] }), ["visao_geral", "listar_conversas", "ver_conversa", "buscar", "adicionar_nota", "atualizar_conversa", ...DA_API], "editar inclui ver")
  assert.equal((await nomes({ escopos: ["*"] })).length, 15)
})

test("com o token do perfil, escrita e envio dependem das travas do servidor MCP", async () => {
  const nomes = async (legado: Cenario["legado"]) => (await montar({}, { legado })).nomes()
  assert.deepEqual(await nomes({}), [...DE_LEITURA, ...DA_API])
  assert.ok((await nomes({ escrita: true })).includes("atualizar_conversa"))
  assert.ok(!(await nomes({ escrita: true })).includes("enviar_mensagem"))
  assert.ok((await nomes({ envio: true })).includes("enviar_template"))
})

test("api_rotas procura no catálogo e diz o que a chave alcança; api_chamar executa a rota", async () => {
  const s = await montar(
    {
      "GET /api_keys/catalog": {
        payload: [
          { method: "GET", path: "/api/v1/accounts/:account_id/automation_rules", action: "automation_rules#index", permissions: ["settings:read"] },
          { method: "DELETE", path: "/api/v1/accounts/:account_id/automation_rules/:id", action: "automation_rules#destroy", permissions: ["settings:write"] },
          { method: "GET", path: "/api/v1/accounts/:account_id/webhooks", action: "webhooks#index", permissions: ["settings:read"] },
        ],
      },
      "GET /automation_rules": { payload: [{ id: 3, name: "Urgentes", actions: [{ action_name: "send_webhook_event", webhook_secret: "SEGREDO-DO-WEBHOOK" }] }] },
      "DELETE /automation_rules/3": new Response(null, { status: 200 }),
    },
    { escopos: ["settings:read"] },
  )
  const rotas = await s.chamar("api_rotas", { procurar: "automation_rules" })
  assert.equal(rotas.dados.total, 2)
  assert.deepEqual(rotas.dados.rotas.map((r: any) => [r.metodo, r.liberada_para_esta_chave]), [["GET", true], ["DELETE", false]])

  const lista = await s.chamar("api_chamar", { caminho: "/api/v1/accounts/:account_id/automation_rules" })
  assert.equal(lista.dados.payload[0].name, "Urgentes")
  assert.ok(!lista.texto.includes("SEGREDO-DO-WEBHOOK"), "credenciais não entram no contexto do modelo")

  await s.chamar("api_chamar", { metodo: "DELETE", caminho: "/api/v1/accounts/7/automation_rules/3" })
  assert.equal(s.enviadas()[0]!.caminho, "/automation_rules/3")
})

test("api_chamar não sai da conta nem aceita caminho por preencher", async () => {
  const s = await montar({}, { escopos: ["*"] })
  assert.match((await s.chamar("api_chamar", { caminho: "/api/v1/accounts/8/conversations" })).texto, /só acessa a conta 7/)
  assert.match((await s.chamar("api_chamar", { caminho: "/api/v1/accounts/:account_id/conversations/:id" })).texto, /Preencha os ids/)
  assert.equal((await s.chamar("api_chamar", { caminho: "/api/v1/profile" })).erro, true)
  assert.equal((await s.chamar("api_chamar", { caminho: "https://outro.site/api/v1/accounts/7/x" })).erro, true)
  assert.equal(s.chamadas.filter((c) => c.caminho !== "/api_keys/current").length, 0)
})

test("api_chamar com token do perfil só altera com escrita e envio ligados", async () => {
  const rotas = { "POST /labels": { id: 1 }, "POST /conversations": { id: 9 }, "POST /conversations/60/transcript": {} }
  const tentativas = [
    { caminho: "/api/v1/accounts/7/labels", corpo: { title: "x" } },
    // caminhos indiretos até o cliente: conversa nova com mensagem e a conversa por e-mail
    { caminho: "/api/v1/accounts/7/conversations", corpo: { inbox_id: 20, contact_id: 5, message: { content: "oi" } } },
    { caminho: "/api/v1/accounts/7/conversations/60/transcript", corpo: { email: "fora@exemplo.test" } },
  ]
  for (const legado of [{}, { escrita: true }, { envio: true }]) {
    const s = await montar(rotas, { legado })
    for (const t of tentativas) assert.match((await s.chamar("api_chamar", { metodo: "POST", ...t })).texto, /só altera dados com CHATWOOT_MCP_ESCRITA e CHATWOOT_MCP_ENVIO/)
    assert.equal(s.enviadas().length, 0, `nada pode sair com ${JSON.stringify(legado)}`)
  }
  const tudo = await montar(rotas, { legado: { escrita: true, envio: true } })
  for (const t of tentativas) assert.equal((await tudo.chamar("api_chamar", { metodo: "POST", ...t })).erro, false)
})

test("a recusa do Chatwoot por falta de permissão da chave vira orientação", async () => {
  const s = await montar({ "GET /conversations/60": () => new Response(JSON.stringify({ error: "This API key is missing the permission: conversations:read", missing_permissions: ["conversations:read"] }), { status: 403 }) })
  const r = await s.chamar("ver_conversa", { conversa_id: 60 })
  assert.match(r.texto, /não tem a permissão conversations:read.*Chaves de API/)
})

test("as ferramentas declaram o risco: leitura não altera nada e envio pede confirmação", async () => {
  const { tools } = await (await montar({}, { escopos: ["*"] })).cliente.listTools()
  const de = (n: string) => tools.find((t) => t.name === n)!.annotations!
  assert.equal(de("ver_conversa").readOnlyHint, true)
  assert.equal(de("adicionar_nota").readOnlyHint, false)
  assert.equal(de("adicionar_nota").destructiveHint, false)
  assert.equal(de("enviar_mensagem").destructiveHint, true)
  assert.equal(de("enviar_template").openWorldHint, true)
  assert.equal(de("api_rotas").readOnlyHint, true)
  assert.equal(de("api_chamar").destructiveHint, true)
})

test("listar_conversas traduz os filtros e devolve um resumo enxuto", async () => {
  const s = await montar({
    "GET /inboxes": CAIXAS,
    "GET /conversations": { data: { meta: { all_count: 1, mine_count: 0, assigned_count: 1, unassigned_count: 0 }, payload: [conversa({ can_reply: false, waiting_since: 1797854400, last_non_activity_message: { message_type: 0, content: "Quanto custa?" } })] } },
  })
  const r = await s.chamar("listar_conversas", { responsavel: "sem_responsavel", etiquetas: ["lead-quente", "cobranca"], so_cliente_aguardando: true, ordenar: "esperando_ha_mais_tempo" })
  const q = s.chamadas.find((c) => c.caminho === "/conversations")!.consulta
  assert.equal(q.get("status"), "open")
  assert.equal(q.get("assignee_type"), "unassigned")
  assert.deepEqual(q.getAll("labels[]"), ["lead-quente", "cobranca"])
  assert.equal(q.get("awaiting_reply"), "true")
  assert.equal(q.get("sort_by"), "waiting_since_asc")
  const c = r.dados.conversas[0]
  assert.equal(c.caixa, "Vendas")
  assert.equal(c.responsavel, "Lucas")
  assert.equal(c.janela_24h, "fechada (só template)")
  assert.equal(c.ultima_mensagem, "Cliente: Quanto custa?")
  assert.ok(!r.texto.includes("SEGREDO-DA-CAIXA"), "segredos da caixa não podem chegar ao modelo")
})

test("visao_geral não repassa tokens das caixas nem do perfil", async () => {
  const s = await montar({
    "GET /inboxes": CAIXAS,
    "GET /teams": [{ id: 1, name: "vendas" }],
    "GET /agents": [{ id: 9, name: "Lucas", role: "agent", availability_status: "online" }],
    "GET /labels": { payload: [{ id: 3, title: "lead-quente" }] },
    "GET /reports/conversations": { open: 4, unattended: 2, unassigned: 1, pending: 0 },
  })
  const r = await s.chamar("visao_geral")
  assert.equal(r.dados.usuario.papel, "administrador")
  assert.equal(r.dados.agora.cliente_sem_resposta, 2)
  assert.equal(r.dados.caixas[0].canal, "WhatsApp")
  assert.deepEqual(r.dados.acesso.permissoes, ["conversas: ver", "contatos: ver", "relatórios: ver", "base de conhecimento: ver", "diretório da conta: ver"])
  assert.ok(!s.chamadas.some((c) => c.caminho === "/inboxes"), "com chave de API o nome das caixas vem sem passar pela rota que traz credenciais")
})

test("ver_conversa monta a transcrição com quem falou, notas e transcrição de áudio", async () => {
  const s = await montar({
    "GET /inboxes": CAIXAS,
    "GET /conversations/60": conversa(),
    "GET /conversations/60/messages": {
      payload: [
        { id: 1, message_type: 0, content: null, created_at: 1797854400, sender: { name: "Ana Souza", type: "contact" }, attachments: [{ file_type: "audio", transcribed_text: "Quero uma proposta" }] },
        { id: 2, message_type: 2, content: "Lucas assumiu a conversa", created_at: 1797854460 },
        { id: 3, message_type: 1, private: true, content: "Cliente pediu desconto", created_at: 1797854520, sender: { name: "Lucas", type: "user" } },
        { id: 4, message_type: 1, content: "Olá, Ana!", created_at: 1797854580, sender: { name: "Sofia", type: "agent_bot" }, status: "failed", content_attributes: { external_error: "131047: janela fechada" } },
      ],
    },
  })
  const r = await s.chamar("ver_conversa", { conversa_id: 60 })
  assert.equal(r.dados.mensagens.length, 3, "atividades do sistema ficam de fora por padrão")
  assert.match(r.dados.mensagens[0], /#1 Cliente \(Ana Souza\): \[áudio, transcrição: Quero uma proposta\]/)
  assert.match(r.dados.mensagens[1], /Nota interna \(Lucas\): Cliente pediu desconto/)
  assert.match(r.dados.mensagens[2], /Robô \(Sofia\): Olá, Ana! \[NÃO ENTREGUE: 131047: janela fechada\]/)
  assert.equal(r.dados.link, "https://chat.exemplo.test/app/accounts/7/conversations/60")
  const semNotas = await s.chamar("ver_conversa", { conversa_id: 60, incluir_notas_internas: false })
  assert.equal(semNotas.dados.mensagens.length, 2)
})

test("erro do Chatwoot vira uma explicação que o modelo consegue usar", async () => {
  const s = await montar({ "GET /inboxes": CAIXAS, "GET /conversations/60": () => new Response(JSON.stringify({ error: "You are not authorized to do this action" }), { status: 403 }) })
  const r = await s.chamar("ver_conversa", { conversa_id: 60 })
  assert.equal(r.erro, true)
  assert.match(r.texto, /perfil deste usuário no Chatwoot não permite/)
  const inexistente = await s.chamar("ver_conversa", { conversa_id: 61 })
  assert.match(inexistente.texto, /Não encontrado/)
})

test("enviar_mensagem não envia com a janela de 24h fechada", async () => {
  const s = await montar({ "GET /conversations/60": conversa({ can_reply: false }) }, { escopos: ENVIO })
  const r = await s.chamar("enviar_mensagem", { conversa_id: 60, texto: "Oi" })
  assert.equal(r.erro, true)
  assert.match(r.texto, /janela de 24 horas/)
  assert.equal(s.enviadas().length, 0)
})

test("enviar_mensagem envia como mensagem pública quando a janela está aberta", async () => {
  const s = await montar({ "GET /conversations/60": conversa(), "POST /conversations/60/messages": { id: 900 } }, { escopos: ENVIO })
  const r = await s.chamar("enviar_mensagem", { conversa_id: 60, texto: "Bom dia, **Ana**" })
  assert.equal(r.dados.mensagem_id, 900)
  assert.deepEqual(s.enviadas()[0]!.corpo, { content: "Bom dia, **Ana**", message_type: "outgoing", private: false })
})

test("enviar_template exige as variáveis e monta os parâmetros no formato do Chatwoot", async () => {
  const rotas = { "GET /conversations/60": conversa({ can_reply: false }), "GET /inboxes/20/message_templates": TEMPLATES, "POST /conversations/60/messages": { id: 901 } }
  const s = await montar(rotas, { escopos: ENVIO })
  const falta = await s.chamar("enviar_template", { conversa_id: 60, template: "retomar_contato", variaveis: { "1": "Ana" } })
  assert.match(falta.texto, /Faltam valores para as variáveis: 2/)
  const reprovado = await s.chamar("enviar_template", { conversa_id: 60, template: "reprovado" })
  assert.match(reprovado.texto, /Não há template aprovado/)
  assert.equal(s.enviadas().length, 0)
  const r = await s.chamar("enviar_template", { conversa_id: 60, template: "retomar_contato", variaveis: { "1": "Ana", "2": "10/01" } })
  assert.equal(r.dados.texto, "Olá Ana, sua fatura vence em 10/01.")
  assert.deepEqual(s.enviadas()[0]!.corpo, {
    content: "Olá Ana, sua fatura vence em 10/01.",
    message_type: "outgoing",
    private: false,
    template_params: { name: "retomar_contato", category: "UTILITY", language: "pt_BR", processed_params: { body: { "1": "Ana", "2": "10/01" } } },
  })
})

test("enviar_template recusa templates com cabeçalho de mídia ou botão com parâmetro", async () => {
  const comMidia = { name: "boleto_pdf", language: "pt_BR", status: "APPROVED", category: "UTILITY", components: [{ type: "HEADER", format: "DOCUMENT" }, { type: "BODY", text: "Segue o boleto." }] }
  const comBotao = { name: "pagar", language: "pt_BR", status: "APPROVED", category: "UTILITY", components: [{ type: "BODY", text: "Pague aqui." }, { type: "BUTTONS", buttons: [{ type: "URL", url: "https://pag.test/{{1}}" }] }] }
  const s = await montar({ "GET /conversations/60": conversa(), "GET /inboxes/20/message_templates": { payload: [comMidia, comBotao] } }, { escopos: ENVIO })
  assert.match((await s.chamar("enviar_template", { conversa_id: 60, template: "boleto_pdf" })).texto, /cabeçalho com mídia ou variável.*pela tela/)
  assert.match((await s.chamar("enviar_template", { conversa_id: 60, template: "pagar" })).texto, /botão com parâmetro/)
  assert.equal(s.enviadas().length, 0)
})

test("enviar_template abre conversa nova com contato e caixa", async () => {
  const s = await montar({ "GET /inboxes/20/message_templates": TEMPLATES, "POST /conversations": { id: 77 } }, { escopos: ENVIO })
  const r = await s.chamar("enviar_template", { contato_id: 5, caixa_id: 20, template: "retomar_contato", variaveis: { "1": "Ana", "2": "10/01" } })
  assert.equal(r.dados.conversa_id, 77)
  const corpo = s.enviadas()[0]!.corpo
  assert.equal(corpo.inbox_id, 20)
  assert.equal(corpo.contact_id, 5)
  assert.equal(corpo.message.template_params.name, "retomar_contato")
})

test("atualizar_conversa preserva as etiquetas que já existiam", async () => {
  const s = await montar(
    { "GET /inboxes": CAIXAS, "GET /conversations/60": conversa(), "GET /conversations/60/labels": { payload: ["lead-quente", "aguardando-cliente"] }, "POST /conversations/60/labels": { payload: [] }, "POST /conversations/60/toggle_status": {} },
    { escopos: ESCRITA },
  )
  await s.chamar("atualizar_conversa", { conversa_id: 60, etiquetas_adicionar: ["proposta-enviada"], etiquetas_remover: ["aguardando-cliente"], status: "resolvida" })
  const [etiquetas, status] = s.enviadas()
  assert.deepEqual(etiquetas!.corpo, { labels: ["lead-quente", "proposta-enviada"] })
  assert.deepEqual(status!.corpo, { status: "resolved" })
})

test("atualizar_conversa abre a conversa antes de trocar o responsável", async () => {
  // Abrir faz o atendente que pediu virar o responsável: se viesse depois, passaria por cima da troca.
  const s = await montar(
    { "GET /inboxes": CAIXAS, "GET /conversations/60": conversa(), "POST /conversations/60/toggle_status": {}, "POST /conversations/60/assignments": {} },
    { escopos: ESCRITA },
  )
  await s.chamar("atualizar_conversa", { conversa_id: 60, status: "aberta", responsavel_id: 10, time_id: 2 })
  assert.deepEqual(s.enviadas().map((c) => [c.caminho, c.corpo]), [
    ["/conversations/60/toggle_status", { status: "open" }],
    ["/conversations/60/assignments", { team_id: 2 }],
    ["/conversations/60/assignments", { assignee_id: 10 }],
  ])
})

test("atualizar_conversa recusa adiar sem data ou para o passado", async () => {
  const s = await montar({}, { escopos: ESCRITA })
  assert.match((await s.chamar("atualizar_conversa", { conversa_id: 60, status: "adiada" })).texto, /informe adiar_ate/)
  assert.match((await s.chamar("atualizar_conversa", { conversa_id: 60, status: "adiada", adiar_ate: "2020-01-01T09:00:00-03:00" })).texto, /data futura/)
  assert.equal(s.enviadas().length, 0)
})

test("relatorio agora junta todas as páginas de pessoas", async () => {
  const pessoa = (id: number) => ({ id, name: `Pessoa ${id}`, availability: "online", metric: { open: 1, unattended: 1 } })
  const s = await montar({
    "GET /reports/conversations": (c: Chamada) =>
      c.consulta.get("type") === "account" ? { open: 27, unattended: 27, unassigned: 0, pending: 0 } : c.consulta.get("page") === "1" ? Array.from({ length: 25 }, (_, i) => pessoa(i + 1)) : [pessoa(26), pessoa(27)],
  })
  const r = await s.chamar("relatorio", { tipo: "agora" })
  assert.equal(r.dados.por_pessoa.length, 27)
  assert.equal(r.dados.por_pessoa.at(-1).nome, "Pessoa 27")
})

test("relatorio converte o dia de Brasília para o período da API e dá nome às linhas", async () => {
  const s = await montar({
    "GET /agents": [{ id: 9, name: "Lucas" }, { id: 10, name: "Luana" }],
    "GET /summary_reports/agent": [
      { id: 9, conversations_count: 12, resolved_conversations_count: 7, avg_first_response_time: 540, avg_reply_time: -3, avg_resolution_time: 90000 },
      { id: 10, conversations_count: 0, resolved_conversations_count: 0 },
    ],
  })
  const r = await s.chamar("relatorio", { tipo: "atendentes", de: "2026-12-01", ate: "2026-12-01" })
  const q = s.chamadas.find((c) => c.caminho === "/summary_reports/agent")!.consulta
  assert.equal(Number(q.get("since")), Date.parse("2026-12-01T03:00:00Z") / 1000)
  assert.equal(Number(q.get("until")), Date.parse("2026-12-02T02:59:59Z") / 1000)
  assert.deepEqual(r.dados.linhas, [{ id: 9, nome: "Lucas", conversas: 12, resolvidas: 7, tempo_medio_primeira_resposta: "9min", tempo_medio_de_resolucao: "1d 1h" }])
  assert.equal(r.dados.sem_movimento_no_periodo, 1)
})

test("inicioDoDia respeita o fuso", () => {
  assert.equal(inicioDoDia("2026-12-21", "America/Sao_Paulo"), Date.parse("2026-12-21T03:00:00Z") / 1000)
  assert.equal(inicioDoDia("2026-12-21", "UTC"), Date.parse("2026-12-21T00:00:00Z") / 1000)
})
