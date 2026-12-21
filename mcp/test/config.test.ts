import assert from "node:assert/strict"
import { test } from "node:test"
import { lerConfig } from "../src/config.ts"
import { componentesNaoSuportados, duracao, limpo, preencherTemplate } from "../src/formato.ts"

const base = { CHATWOOT_URL: "https://chat.exemplo.test/", CHATWOOT_API_TOKEN: "token-de-teste-123" }

test("por padrão é local, só leitura, conta 1", () => {
  const c = lerConfig(base, [])
  assert.equal(c.transporte, "stdio")
  assert.equal(c.url, "https://chat.exemplo.test")
  assert.equal(c.conta, 1)
  assert.equal(c.escrita, false)
  assert.equal(c.envio, false)
})

test("escrita e envio só ligam com sim explícito", () => {
  const c = lerConfig({ ...base, CHATWOOT_MCP_ESCRITA: "sim", CHATWOOT_MCP_ENVIO: "talvez" }, [])
  assert.equal(c.escrita, true)
  assert.equal(c.envio, false)
})

test("modo local exige o token; modo http recusa um token fixo", () => {
  assert.throws(() => lerConfig({ CHATWOOT_URL: base.CHATWOOT_URL }, []), /CHATWOOT_API_TOKEN: obrigatório/)
  assert.throws(() => lerConfig(base, ["--http"]), /não é usado no modo http/)
  assert.equal(lerConfig({ CHATWOOT_URL: base.CHATWOOT_URL, MCP_HOSTS_PERMITIDOS: "mcp.exemplo.test, outro.test" }, ["--http"]).hostsPermitidos.length, 2)
})

test("endereço inválido é recusado com explicação", () => {
  assert.throws(() => lerConfig({ CHATWOOT_URL: "chat", CHATWOOT_API_TOKEN: base.CHATWOOT_API_TOKEN }, []), /CHATWOOT_URL/)
})

test("formatações", () => {
  assert.equal(duracao(45), "45s")
  assert.equal(duracao(8100), "2h 15min")
  assert.equal(duracao(0), null)
  assert.equal(duracao(-10), null)
  assert.deepEqual(limpo({ a: 1, b: null, c: "", d: [], e: {}, f: false }), { a: 1, f: false })
  assert.deepEqual(componentesNaoSuportados({ components: [{ type: "HEADER", format: "TEXT", text: "Olá" }, { type: "BODY", text: "x" }, { type: "BUTTONS", buttons: [{ type: "QUICK_REPLY", text: "Sim" }, { type: "URL", url: "https://coesa.test" }] }] }), [])
  assert.deepEqual(componentesNaoSuportados({ components: [{ type: "HEADER", format: "TEXT", text: "Olá {{1}}" }] }), ["cabeçalho com mídia ou variável"])
  assert.equal(preencherTemplate("Oi {{1}}, {{ nome }} e {{3}}", { "1": "Ana", nome: "Bia" }), "Oi Ana, Bia e {{3}}")
})
