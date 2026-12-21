import { ErroChatwoot, type Chatwoot } from "./chatwoot.ts"
import { criarFormato } from "./formato.ts"

export interface Opcoes {
  fuso: string
  /** Só valem para o token do perfil (sem permissões próprias). Com chave de API quem manda é a chave. */
  escrita: boolean
  envio: boolean
}

/** Quem está por trás do token e o que ele alcança (GET /api_keys/current do fork). */
export interface Acesso {
  /** Token do perfil ou de bot: não tem permissões próprias, vale o que o usuário pode. */
  legado: boolean
  escopos: string[]
  chave?: { nome: string; validade: string | null }
  usuario?: { id: number; nome: string; papel: string; permissoes: string[] }
  conta?: { id: number; nome: string }
  caixas?: any[]
}

/** A mesma regra do servidor (ApiKeys::Permissions.granted?): escrever inclui ler; settings inclui o diretório. */
export function concedido(escopos: string[], pedido: string): boolean {
  if (escopos.includes("*") || escopos.includes(pedido)) return true
  const [area, nivel] = pedido.split(":")
  if (nivel !== "read") return false
  return escopos.includes(`${area}:write`) || (area === "workspace" && (escopos.includes("settings:read") || escopos.includes("settings:write")))
}

/** Guarda por alguns minutos o que quase não muda (caixas, pessoas, times), para não repetir chamadas a cada ferramenta. */
function lembrar<T>(buscar: () => Promise<T>, validadeMs = 5 * 60_000): () => Promise<T> {
  let valor: Promise<T> | undefined
  let ate = 0
  return () => {
    if (!valor || Date.now() > ate) {
      ate = Date.now() + validadeMs
      valor = buscar().catch((e) => {
        valor = undefined
        throw e
      })
    }
    return valor
  }
}

export function criarContexto(cw: Chatwoot, opcoes: Opcoes) {
  const acesso = lembrar(async (): Promise<Acesso> => {
    try {
      const r = await cw.get("/api_keys/current")
      return {
        legado: !r?.api_key,
        escopos: r?.scopes ?? ["*"],
        chave: r?.api_key ? { nome: r.api_key.name, validade: r.api_key.expires_at ?? null } : undefined,
        usuario: r?.user ? { id: r.user.id, nome: r.user.name, papel: r.user.role, permissoes: r.user.permissions ?? [] } : undefined,
        conta: r?.account ? { id: r.account.id, nome: r.account.name } : undefined,
        caixas: r?.inboxes,
      }
    } catch (e) {
      // Chatwoot sem o recurso de chaves de API (404): vale o token do perfil, que alcança o que o usuário alcança.
      if (!(e instanceof ErroChatwoot) || e.status !== 404) throw e
      const perfil = await cw.perfil()
      const conta = (perfil?.accounts ?? []).find((c: any) => Number(c.id) === cw.conta)
      if (!conta) throw new ErroChatwoot(401, `O usuário deste token não participa da conta ${cw.conta} do Chatwoot.`)
      return {
        legado: true,
        escopos: ["*"],
        usuario: { id: perfil.id, nome: perfil.available_name || perfil.name, papel: conta.role, permissoes: conta.permissions ?? [] },
        conta: { id: cw.conta, nome: conta.name },
      }
    }
  })

  /** A chave alcança isto? Com token do perfil, escrever e enviar ainda dependem das travas do servidor MCP. */
  function pode(a: Acesso, escopo: string): boolean {
    if (!concedido(a.escopos, escopo)) return false
    if (!a.legado) return true
    if (escopo.endsWith(":send")) return opcoes.envio
    return escopo.endsWith(":write") ? opcoes.escrita : true
  }

  // O nome das caixas vem junto com as permissões, sem as credenciais dos canais que /inboxes devolve.
  const caixas = lembrar(async (): Promise<any[]> => (await acesso()).caixas ?? (await cw.get("/inboxes"))?.payload ?? [])
  const agentes = lembrar(async (): Promise<any[]> => (await cw.get("/agents")) ?? [])
  const times = lembrar(async (): Promise<any[]> => (await cw.get("/teams")) ?? [])
  const etiquetas = lembrar(async (): Promise<any[]> => (await cw.get("/labels"))?.payload ?? [])
  const catalogo = lembrar(async (): Promise<any[]> => (await cw.get("/api_keys/catalog"))?.payload ?? [], 30 * 60_000)
  return {
    cw,
    opcoes,
    formato: criarFormato(opcoes.fuso),
    acesso,
    pode,
    caixas,
    agentes,
    times,
    etiquetas,
    catalogo,
    async nomesDasCaixas(): Promise<Map<number, string>> {
      return new Map((await caixas().catch(() => [])).map((c) => [Number(c.id), String(c.name)]))
    },
  }
}
export type Contexto = ReturnType<typeof criarContexto>
