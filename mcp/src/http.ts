import { createHash } from "node:crypto"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import { hostHeaderValidation, localhostHostValidation, localhostOriginValidation, originValidation, toNodeHandler } from "@modelcontextprotocol/node"
import { createMcpHandler } from "@modelcontextprotocol/server"
import { criarChatwoot, ErroChatwoot } from "./chatwoot.ts"
import type { Config } from "./config.ts"
import { criarContexto, type Contexto } from "./contexto.ts"
import { criarServidor, VERSAO } from "./servidor.ts"

const VALIDADE_DO_ACESSO_MS = 5 * 60_000
const MAX_RECUSAS_POR_MINUTO = 20
const MAX_ENDERECOS = 5000

interface Acesso {
  ctx: Contexto
  usuario: string
  ate: number
}

/**
 * Modo http: cada pessoa manda a própria chave de API do Chatwoot (ou o token do perfil) em "Authorization: Bearer <token>".
 * O servidor confere o token no Chatwoot (e se a pessoa pertence à conta) antes de atender, e tudo o que ela fizer
 * sai com as permissões e o nome dela. Nenhum token fica guardado em disco.
 */
export function iniciarHttp(cfg: Config, buscar: typeof fetch = fetch) {
  const acessos = new Map<string, Acesso>()
  const recusas = new Map<string, { n: number; ate: number }>()

  async function autenticar(token: string): Promise<Acesso | null> {
    const chave = createHash("sha256").update(token).digest("hex")
    const guardado = acessos.get(chave)
    if (guardado && guardado.ate > Date.now()) return guardado
    acessos.delete(chave)
    const cw = criarChatwoot({ url: cfg.url, conta: cfg.conta, token }, buscar)
    const ctx = criarContexto(cw, cfg)
    let quem
    try {
      // Confere no Chatwoot se a chave (ou o token) vale para esta conta e o que ela alcança.
      quem = await ctx.acesso()
    } catch (e) {
      if (e instanceof ErroChatwoot && [401, 403].includes(e.status)) return null
      throw e
    }
    const acesso = { ctx, usuario: `usuario:${quem.usuario?.id ?? "?"}`, ate: Date.now() + VALIDADE_DO_ACESSO_MS }
    if (acessos.size > 500) acessos.clear()
    acessos.set(chave, acesso)
    return acesso
  }

  function muitasRecusas(ip: string, contar: boolean): boolean {
    const agora = Date.now()
    const r = recusas.get(ip)
    if (!r || r.ate < agora) {
      if (contar) {
        // O endereço pode vir do x-forwarded-for, que o cliente controla: o mapa não pode crescer sem limite.
        if (recusas.size >= MAX_ENDERECOS) for (const [k, v] of recusas) if (v.ate < agora) recusas.delete(k)
        if (recusas.size >= MAX_ENDERECOS) recusas.clear()
        recusas.set(ip, { n: 1, ate: agora + 60_000 })
      }
      return false
    }
    if (contar) r.n++
    return r.n > MAX_RECUSAS_POR_MINUTO
  }

  const mcp = createMcpHandler(({ authInfo }) => {
    const acesso = authInfo && acessos.get(createHash("sha256").update(authInfo.token).digest("hex"))
    if (!acesso) throw new Error("requisição sem acesso validado")
    return criarServidor(acesso.ctx)
  })
  const atender = toNodeHandler(mcp, { onerror: (e) => console.error("[chatwoot-mcp] erro no http:", e.message) })

  const local = cfg.hostsPermitidos.length === 0
  const hostValido = local ? localhostHostValidation() : hostHeaderValidation(cfg.hostsPermitidos)
  const origemValida = local ? localhostOriginValidation() : originValidation(cfg.hostsPermitidos)

  const responder = (res: ServerResponse, status: number, corpo: unknown, cabecalhos: Record<string, string> = {}) => {
    res.writeHead(status, { "content-type": "application/json", ...cabecalhos })
    res.end(JSON.stringify(corpo))
  }

  const servidor = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const caminho = (req.url ?? "/").split("?")[0]
      if (req.method === "GET" && caminho === "/health") return responder(res, 200, { ok: true, servico: "chatwoot-mcp", versao: VERSAO })
      if (caminho !== "/mcp") return responder(res, 404, { erro: "Use o endereço /mcp" })
      if (!hostValido(req, res) || !origemValida(req, res)) return

      const ip = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "?").split(",")[0]!.trim()
      if (muitasRecusas(ip, false)) return responder(res, 429, { erro: "Muitas tentativas recusadas. Aguarde um minuto." })
      const [esquema, token] = String(req.headers.authorization ?? "").split(" ")
      const acesso = esquema?.toLowerCase() === "bearer" && token && token.length >= 10 ? await autenticar(token) : null
      if (!acesso) {
        muitasRecusas(ip, true)
        return responder(res, 401, { erro: "Envie a sua chave de API do Chatwoot em Authorization: Bearer <chave>." }, { "www-authenticate": 'Bearer realm="chatwoot-mcp"' })
      }
      ;(req as IncomingMessage & { auth?: unknown }).auth = { token, clientId: acesso.usuario, scopes: [] }
      await atender(req, res)
    } catch (e) {
      console.error("[chatwoot-mcp] erro no http:", e)
      if (!res.headersSent) responder(res, 502, { erro: "Não consegui confirmar o acesso no Chatwoot agora. Tente de novo." })
      else res.end()
    }
  })
  servidor.listen(cfg.porta, cfg.host, () => console.error(`[chatwoot-mcp] http em http://${cfg.host}:${cfg.porta}/mcp (Chatwoot: ${cfg.url}, conta ${cfg.conta}, escrita ${cfg.escrita ? "sim" : "não"}, envio ${cfg.envio ? "sim" : "não"})`))
  return servidor
}
