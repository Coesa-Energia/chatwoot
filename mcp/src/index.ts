#!/usr/bin/env node
import { serveStdio } from "@modelcontextprotocol/server/stdio"
import { criarChatwoot } from "./chatwoot.ts"
import { lerConfig } from "./config.ts"
import { criarContexto } from "./contexto.ts"
import { iniciarHttp } from "./http.ts"
import { criarServidor } from "./servidor.ts"

// No modo local a saída padrão é o canal do protocolo: todo aviso vai para a saída de erro.
let cfg
try {
  cfg = lerConfig()
} catch (e) {
  console.error(`[chatwoot-mcp] ${(e as Error).message}`)
  process.exit(1)
}

if (cfg.transporte === "http") {
  iniciarHttp(cfg)
} else {
  const ctx = criarContexto(criarChatwoot({ url: cfg.url, conta: cfg.conta, token: cfg.token! }), cfg)
  serveStdio(() => criarServidor(ctx))
  console.error(`[chatwoot-mcp] local (stdio). Chatwoot: ${cfg.url}, conta ${cfg.conta}, escrita ${cfg.escrita ? "sim" : "não"}, envio ${cfg.envio ? "sim" : "não"}`)
}
