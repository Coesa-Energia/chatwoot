/**
 * Transforma as respostas da API (enormes, com tokens de caixa, URLs assinadas e campos de tela) no mínimo que um
 * assistente precisa para entender. Tudo em português, com datas no fuso de Brasília.
 */

const LIMITE_MENSAGEM = 1500
const LIMITE_TRECHO = 160

export function criarFormato(fuso: string) {
  const dataHora = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })

  /** Aceita segundos (a API usa quase sempre), milissegundos ou texto ISO. */
  function quando(v: unknown): string | null {
    if (v === null || v === undefined || v === "") return null
    const d = typeof v === "number" ? new Date(v < 1e12 ? v * 1000 : v) : new Date(String(v))
    if (Number.isNaN(d.getTime())) return null
    return dataHora.format(d).replace(",", "")
  }

  return { quando }
}
export type Formato = ReturnType<typeof criarFormato>

export const cortar = (texto: unknown, limite: number): string => {
  const t = String(texto ?? "").trim()
  return t.length > limite ? t.slice(0, limite).trimEnd() + "…" : t
}

/** Segundos em "2h 15min", "3d 4h", "45s". */
export function duracao(segundos: unknown): string | null {
  const s = Number(segundos)
  // Zero ou negativo é média sem dados (ou relógio fora de ordem em mensagens importadas): melhor omitir do que enganar.
  if (segundos === null || segundos === undefined || !Number.isFinite(s) || s <= 0) return null
  if (s < 60) return `${Math.round(s)}s`
  const min = Math.floor(s / 60)
  if (min < 60) return `${min}min`
  const h = Math.floor(min / 60)
  if (h < 24) return min % 60 ? `${h}h ${min % 60}min` : `${h}h`
  const d = Math.floor(h / 24)
  return h % 24 ? `${d}d ${h % 24}h` : `${d}d`
}

const STATUS: Record<string, string> = { open: "aberta", resolved: "resolvida", pending: "pendente (com o robô)", snoozed: "adiada" }
const PRIORIDADE: Record<string, string> = { urgent: "urgente", high: "alta", medium: "média", low: "baixa" }
const CANAL: Record<string, string> = {
  "Channel::Whatsapp": "WhatsApp",
  "Channel::TwilioSms": "SMS/WhatsApp (Twilio)",
  "Channel::WebWidget": "Chat do site",
  "Channel::Email": "E-mail",
  "Channel::Api": "API",
  "Channel::Telegram": "Telegram",
  "Channel::Instagram": "Instagram",
  "Channel::FacebookPage": "Facebook",
  "Channel::Voice": "Telefone",
}
export const nomeDoCanal = (tipo: unknown) => CANAL[String(tipo)] ?? String(tipo ?? "").replace("Channel::", "")
export const nomeDoStatus = (s: unknown) => STATUS[String(s)] ?? String(s ?? "")

/** Remove chaves vazias para a resposta não gastar contexto com null, "" e listas vazias. */
export function limpo<T extends Record<string, unknown>>(o: T): Partial<T> {
  const r: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(o)) {
    if (v === null || v === undefined || v === "") continue
    if (Array.isArray(v) && v.length === 0) continue
    if (typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length === 0) continue
    r[k] = v
  }
  return r as Partial<T>
}

function anexos(lista: any[] | undefined): string {
  if (!lista?.length) return ""
  return lista
    .map((a) => {
      const tipo = String(a?.file_type ?? "arquivo")
      const transcricao = String(a?.transcribed_text ?? "").trim()
      if (tipo === "audio") return transcricao ? `[áudio, transcrição: ${cortar(transcricao, LIMITE_MENSAGEM)}]` : "[áudio sem transcrição]"
      if (tipo === "image") return "[imagem]"
      if (tipo === "video") return "[vídeo]"
      if (tipo === "location") return "[localização]"
      if (tipo === "contact") return "[cartão de contato]"
      return `[arquivo${a?.extension ? " ." + a.extension : ""}]`
    })
    .join(" ")
}

/** Quem falou, do jeito que o time fala: Cliente, Atendente, Robô, Nota interna. */
function autor(m: any): string {
  const nome = m?.sender?.available_name || m?.sender?.name
  const tipo = String(m?.sender?.type ?? m?.sender_type ?? "").toLowerCase()
  if (m?.private) return `Nota interna${nome ? ` (${nome})` : ""}`
  if (m?.message_type === 0) return `Cliente${nome ? ` (${nome})` : ""}`
  if (m?.message_type === 2) return "Sistema"
  if (tipo.includes("bot")) return `Robô${nome ? ` (${nome})` : ""}`
  if (tipo === "user") return `Atendente${nome ? ` (${nome})` : ""}`
  return m?.message_type === 3 ? "Mensagem automática" : "Automação"
}

/** Uma linha por mensagem: "[21/12/2026 14:03] Cliente (Ana): texto". */
export function linhaDaMensagem(m: any, f: Formato): string {
  const partes: string[] = []
  const template = m?.additional_attributes?.template_params?.name
  if (template) partes.push(`(template ${template})`)
  const texto = cortar(m?.content, LIMITE_MENSAGEM)
  if (texto) partes.push(texto)
  const a = anexos(m?.attachments)
  if (a) partes.push(a)
  if (m?.content_attributes?.deleted) partes.push("[apagada]")
  if (m?.status === "failed") partes.push(`[NÃO ENTREGUE${m?.content_attributes?.external_error ? ": " + cortar(m.content_attributes.external_error, 200) : ""}]`)
  return `[${f.quando(m?.created_at) ?? "?"}] #${m?.id} ${autor(m)}: ${partes.join(" ") || "(sem texto)"}`
}

export function trechoDaUltima(m: any): string | null {
  if (!m) return null
  const quem = m.private ? "Nota" : m.message_type === 0 ? "Cliente" : m.message_type === 2 ? "Sistema" : "Equipe"
  const texto = cortar(m.content, LIMITE_TRECHO) || anexos(m.attachments) || "(sem texto)"
  return `${quem}: ${texto}`
}

export function resumoDaConversa(c: any, f: Formato, caixas: Map<number, string>) {
  const contato = c?.meta?.sender ?? {}
  const responsavel = c?.meta?.assignee
  return limpo({
    id: c?.id,
    contato: contato.name,
    telefone: contato.phone_number,
    contato_id: contato.id,
    caixa: caixas.get(Number(c?.inbox_id)) ?? `caixa ${c?.inbox_id}`,
    caixa_id: c?.inbox_id,
    status: nomeDoStatus(c?.status),
    prioridade: PRIORIDADE[String(c?.priority)] ?? null,
    responsavel: responsavel ? `${responsavel.available_name || responsavel.name}${c?.meta?.assignee_type === "AgentBot" ? " (robô)" : ""}` : "ninguém",
    time: c?.meta?.team?.name,
    etiquetas: c?.labels,
    nao_lidas: c?.unread_count || null,
    cliente_aguardando_desde: c?.waiting_since ? f.quando(c.waiting_since) : null,
    janela_24h: c?.can_reply === false ? "fechada (só template)" : "aberta",
    adiada_ate: f.quando(c?.snoozed_until),
    ultima_atividade: f.quando(c?.last_activity_at ?? c?.timestamp),
    ultima_mensagem: trechoDaUltima(c?.last_non_activity_message),
    criada_em: f.quando(c?.created_at),
  })
}

export function resumoDoContato(c: any, f: Formato) {
  return limpo({
    id: c?.id,
    nome: c?.name,
    telefone: c?.phone_number,
    email: c?.email,
    identificador: c?.identifier,
    empresa: c?.additional_attributes?.company_name,
    cidade: c?.additional_attributes?.city,
    bloqueado: c?.blocked ? true : null,
    atributos: c?.custom_attributes,
    ultima_atividade: f.quando(c?.last_activity_at),
    criado_em: f.quando(c?.created_at),
  })
}

/** Texto do corpo de um template e as variáveis que ele pede ({{1}}, {{nome}}). */
export function corpoDoTemplate(t: any): { texto: string; variaveis: string[] } {
  const corpo = (t?.components ?? []).find((c: any) => String(c?.type).toUpperCase() === "BODY")
  const texto = String(corpo?.text ?? "")
  const variaveis = [...new Set([...texto.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1]!))]
  return { texto, variaveis }
}

/** O que enviar_template ainda não preenche: cabeçalho com mídia ou variável e botão com parâmetro. */
export function componentesNaoSuportados(t: any): string[] {
  const faltas = new Set<string>()
  for (const c of t?.components ?? []) {
    const tipo = String(c?.type).toUpperCase()
    if (tipo === "HEADER" && (String(c?.format ?? "TEXT").toUpperCase() !== "TEXT" || /\{\{/.test(String(c?.text ?? "")))) faltas.add("cabeçalho com mídia ou variável")
    if (tipo === "BUTTONS" && (c?.buttons ?? []).some((b: any) => /\{\{/.test(String(b?.url ?? "")) || String(b?.type).toUpperCase() === "COPY_CODE")) faltas.add("botão com parâmetro")
  }
  return [...faltas]
}

export function preencherTemplate(texto: string, valores: Record<string, string>): string {
  return texto.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (tudo, chave: string) => valores[chave] ?? tudo)
}
