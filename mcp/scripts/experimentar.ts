/**
 * Liga o servidor como um cliente MCP de verdade faria (modo local) e chama as ferramentas de leitura contra o
 * Chatwoot do .env. Serve para conferir uma instalação: `npm run experimentar`.
 * Com `--escrita` também testa nota interna e etiquetas na conversa informada: `npm run experimentar -- --escrita 60`.
 */
import { Client } from "@modelcontextprotocol/client"
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio"

process.loadEnvFile(".env")
const escrita = process.argv.indexOf("--escrita")
const conversaDeTeste = escrita > -1 ? Number(process.argv[escrita + 1]) : 0

const cliente = new Client({ name: "experimentar", version: "1.0.0" })
await cliente.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: ["src/index.ts"],
    env: { ...(process.env as Record<string, string>), CHATWOOT_MCP_ESCRITA: conversaDeTeste ? "sim" : "nao", CHATWOOT_MCP_ENVIO: "nao" },
    stderr: "ignore",
  }),
)

const { tools } = await cliente.listTools()
console.log(`Ferramentas (${tools.length}): ${tools.map((t) => t.name).join(", ")}\n`)

let falhas = 0
async function chamar(nome: string, argumentos: Record<string, unknown> = {}, esperaErro = false): Promise<any> {
  const r: any = await cliente.callTool({ name: nome, arguments: argumentos })
  const texto: string = r.content?.[0]?.text ?? ""
  const certo = !!r.isError === esperaErro
  if (!certo) falhas++
  console.log(`${certo ? "ok  " : "FALHA"} ${nome} ${JSON.stringify(argumentos)} → ${texto.length} caracteres${r.isError ? " (erro)" : ""}`)
  console.log(`     ${texto.slice(0, 700).replaceAll("\n", " ")}${texto.length > 700 ? "…" : ""}\n`)
  try {
    return JSON.parse(texto)
  } catch {
    return texto
  }
}

const geral = await chamar("visao_geral")
const lista = await chamar("listar_conversas", { status: "todas" })
await chamar("listar_conversas", { so_cliente_aguardando: true, ordenar: "esperando_ha_mais_tempo" })
const primeira = lista?.conversas?.[0]
if (primeira) {
  await chamar("ver_conversa", { conversa_id: primeira.id })
  await chamar("ver_conversa", { conversa_id: primeira.id, limite_de_mensagens: 2, incluir_atividades: true })
  await chamar("ver_contato", { contato_id: primeira.contato_id })
  await chamar("buscar", { texto: String(primeira.contato ?? "a").split(" ")[0] })
}
await chamar("ver_contato", { procurar: "zzz-ninguem-zzz" })
await chamar("buscar", { texto: "conta", onde: ["mensagens", "artigos"] })
await chamar("relatorio", { tipo: "agora" })
await chamar("relatorio", { tipo: "conta" })
await chamar("relatorio", { tipo: "atendentes", de: "2026-10-01", ate: "2026-12-21" })
await chamar("relatorio", { tipo: "caixas", de: "2026-10-01", ate: "2026-12-21" })
await chamar("relatorio", { tipo: "etiquetas", de: "2026-10-01", ate: "2026-12-21" })
const whatsapp = geral?.caixas?.find((c: any) => c.canal === "WhatsApp")
if (whatsapp) await chamar("listar_templates", { caixa_id: whatsapp.id })
await chamar("respostas_prontas")
await chamar("ver_conversa", { conversa_id: 99999999 }, true)
await chamar("relatorio", { tipo: "conta", de: "2026-12-10", ate: "2026-12-01" }, true)

if (conversaDeTeste) {
  await chamar("adicionar_nota", { conversa_id: conversaDeTeste, texto: "Nota de teste do servidor MCP." })
  await chamar("atualizar_conversa", { conversa_id: conversaDeTeste, etiquetas_adicionar: ["teste-mcp"], prioridade: "alta" })
  await chamar("atualizar_conversa", { conversa_id: conversaDeTeste, etiquetas_remover: ["teste-mcp"], prioridade: "nenhuma" })
  await chamar("atualizar_conversa", { conversa_id: conversaDeTeste }, true)
  await chamar("atualizar_conversa", { conversa_id: conversaDeTeste, status: "adiada" }, true)
}

await cliente.close()
console.log(falhas ? `${falhas} chamada(s) com resultado inesperado.` : "Tudo certo.")
process.exit(falhas ? 1 : 0)
