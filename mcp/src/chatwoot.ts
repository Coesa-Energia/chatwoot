/** Cliente mínimo da API do Chatwoot. O token é o de acesso de uma pessoa (ou de um bot): a API aplica as permissões dela. */
export interface ConfigChatwoot {
  url: string
  conta: number
  token: string
}

export type Consulta = Record<string, string | number | boolean | string[] | undefined | null>

/** Erro com texto pronto para o modelo entender e se corrigir (ou explicar ao usuário). */
export class ErroChatwoot extends Error {
  status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.name = "ErroChatwoot"
    this.status = status
  }
}

function explicar(status: number, corpo: string): string {
  let detalhe = ""
  try {
    const j = JSON.parse(corpo)
    const faltando = Array.isArray(j?.missing_permissions) ? j.missing_permissions.join(", ") : ""
    if (status === 403 && faltando) return `A chave de API em uso não tem a permissão ${faltando}. Um administrador pode criar outra chave com essa permissão em Configurações › Chaves de API.`
    if (status === 403 && /not available to API keys/i.test(String(j?.error))) return "Esta rota não aceita chaves de API (gerenciar chaves, perfil do usuário e entrar como outra pessoa só pela tela)."
    detalhe = String(j?.error ?? j?.message ?? (Array.isArray(j?.errors) ? j.errors.join("; ") : "") ?? "")
  } catch {
    /* corpo não é JSON: fica sem detalhe */
  }
  detalhe = detalhe.slice(0, 300)
  const sufixo = detalhe ? ` (${detalhe})` : ""
  if (status === 401) return `O Chatwoot recusou o token de acesso: inválido, trocado ou sem acesso a esta conta${sufixo}.`
  if (status === 403) return `O perfil deste usuário no Chatwoot não permite esta ação${sufixo}.`
  if (status === 404) return `Não encontrado no Chatwoot, ou este usuário não tem acesso${sufixo}. Confira o número informado.`
  if (status === 422 || status === 400) return `O Chatwoot não aceitou os dados enviados${sufixo}.`
  if (status === 429) return "O Chatwoot limitou as chamadas por excesso de requisições. Aguarde um minuto e tente de novo."
  return `O Chatwoot respondeu com erro ${status}${sufixo}.`
}

export function criarChatwoot(cfg: ConfigChatwoot, buscar: typeof fetch = fetch) {
  const raiz = cfg.url.replace(/\/+$/, "")

  function montar(caminho: string, consulta?: Consulta): string {
    const u = new URL(raiz + caminho)
    for (const [k, v] of Object.entries(consulta ?? {})) {
      if (v === undefined || v === null || v === "") continue
      if (Array.isArray(v)) for (const item of v) u.searchParams.append(`${k}[]`, item)
      else u.searchParams.set(k, String(v))
    }
    return u.toString()
  }

  async function chamar(metodo: string, caminhoCompleto: string, consulta?: Consulta, corpo?: unknown): Promise<any> {
    let r: Response
    try {
      r = await buscar(montar(caminhoCompleto, consulta), {
        method: metodo,
        headers: { api_access_token: cfg.token, "content-type": "application/json", accept: "application/json" },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
        signal: AbortSignal.timeout(20_000),
      })
    } catch (e) {
      const nome = (e as Error)?.name
      if (nome === "TimeoutError" && metodo !== "GET")
        throw new ErroChatwoot(0, "O Chatwoot demorou mais de 20 segundos e não dá para saber se a ação foi feita. Confira (por exemplo com ver_conversa) antes de repetir, para não enviar ou alterar em dobro.")
      throw new ErroChatwoot(0, nome === "TimeoutError" ? "O Chatwoot demorou mais de 20 segundos para responder. Tente de novo." : `Não consegui falar com o Chatwoot em ${raiz}.`)
    }
    const texto = await r.text()
    if (!r.ok) throw new ErroChatwoot(r.status, explicar(r.status, texto))
    if (!texto) return null
    try {
      return JSON.parse(texto)
    } catch {
      return texto
    }
  }

  const v1 = `/api/v1/accounts/${cfg.conta}`
  const v2 = `/api/v2/accounts/${cfg.conta}`
  return {
    conta: cfg.conta,
    url: raiz,
    /** Rotas da conta, API v1 (conversas, contatos, caixas...). */
    get: (caminho: string, consulta?: Consulta) => chamar("GET", v1 + caminho, consulta),
    post: (caminho: string, corpo?: unknown) => chamar("POST", v1 + caminho, undefined, corpo ?? {}),
    put: (caminho: string, corpo?: unknown) => chamar("PUT", v1 + caminho, undefined, corpo ?? {}),
    /** Relatórios (API v2). */
    relatorio: (caminho: string, consulta?: Consulta) => chamar("GET", v2 + caminho, consulta),
    /** Qualquer rota, com o caminho completo (/api/v1/accounts/1/...). */
    bruto: (metodo: string, caminhoCompleto: string, consulta?: Consulta, corpo?: unknown) => chamar(metodo, caminhoCompleto, consulta, corpo),
    /** Quem é o dono do token. */
    perfil: () => chamar("GET", "/api/v1/profile"),
  }
}
export type Chatwoot = ReturnType<typeof criarChatwoot>
