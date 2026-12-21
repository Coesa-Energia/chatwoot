import * as z from "zod"

const simNao = z
  .string()
  .optional()
  .transform((v) => ["sim", "true", "1", "on"].includes((v ?? "").trim().toLowerCase()))

const Ambiente = z.object({
  CHATWOOT_URL: z.url({ error: "CHATWOOT_URL precisa ser o endereço do Chatwoot (ex.: https://chat.suaempresa.com.br)" }),
  CHATWOOT_ACCOUNT_ID: z.coerce.number().int().positive().default(1),
  /** Só no modo local (stdio). No modo http cada pessoa manda o próprio token. */
  CHATWOOT_API_TOKEN: z.string().min(10).optional(),
  /** Libera nota interna, status, responsável, etiquetas e dados do contato. */
  CHATWOOT_MCP_ESCRITA: simNao,
  /** Libera o que chega ao cliente: mensagem e template do WhatsApp. */
  CHATWOOT_MCP_ENVIO: simNao,
  MCP_TRANSPORTE: z.enum(["stdio", "http"]).default("stdio"),
  PORT: z.coerce.number().int().positive().default(8787),
  HOST: z.string().default("127.0.0.1"),
  /** Nomes de host aceitos no modo http quando publicado (ex.: chatwoot-mcp.up.railway.app). Vazio: só localhost. */
  MCP_HOSTS_PERMITIDOS: z.string().default(""),
  FUSO: z.string().default("America/Sao_Paulo"),
})

export interface Config {
  url: string
  conta: number
  token?: string
  escrita: boolean
  envio: boolean
  transporte: "stdio" | "http"
  porta: number
  host: string
  hostsPermitidos: string[]
  fuso: string
}

export function lerConfig(env: NodeJS.ProcessEnv = process.env, args: string[] = process.argv.slice(2)): Config {
  const r = Ambiente.safeParse(env)
  if (!r.success) throw new Error("Configuração inválida:\n" + r.error.issues.map((i) => `- ${i.path.join(".")}: ${i.message}`).join("\n"))
  const e = r.data
  const transporte = args.includes("--http") ? "http" : e.MCP_TRANSPORTE
  if (transporte === "stdio" && !e.CHATWOOT_API_TOKEN) throw new Error("Configuração inválida:\n- CHATWOOT_API_TOKEN: obrigatório no modo local (Perfil › Token de acesso, no Chatwoot)")
  if (transporte === "http" && e.CHATWOOT_API_TOKEN)
    throw new Error("Configuração inválida:\n- CHATWOOT_API_TOKEN não é usado no modo http: cada pessoa envia o próprio token no cabeçalho Authorization. Remova a variável.")
  return {
    url: e.CHATWOOT_URL.replace(/\/+$/, ""),
    conta: e.CHATWOOT_ACCOUNT_ID,
    token: e.CHATWOOT_API_TOKEN,
    escrita: e.CHATWOOT_MCP_ESCRITA,
    envio: e.CHATWOOT_MCP_ENVIO,
    transporte,
    porta: e.PORT,
    host: e.HOST,
    hostsPermitidos: e.MCP_HOSTS_PERMITIDOS.split(",").map((h) => h.trim()).filter(Boolean),
    fuso: e.FUSO,
  }
}
