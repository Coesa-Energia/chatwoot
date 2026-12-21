# MCP do Chatwoot: guia para usar e testar

Roquette, este é o servidor MCP do nosso Chatwoot (https://chatwoot.coesasolar.com.br). Ele deixa o Claude consultar e, se você liberar, mexer no Chatwoot em linguagem natural: "quem está esperando resposta há mais tempo?", "resume a conversa 1234", "como foi o time de vendas esta semana?".

Ele roda no seu computador, iniciado pelo próprio Claude, e conversa com o Chatwoot pela API. Não tem banco e não guarda nada. Tudo o que ele faz sai **no seu nome e com as suas permissões** no Chatwoot.

## 1. O que você precisa

- **Node 22.18 ou mais novo** (`node --version`). Ele roda o TypeScript direto, sem build.
- **Claude Code** (terminal ou app) ou **Claude Desktop**. O Claude no site e no celular ainda não serve (explico no fim).
- O **token de acesso** do seu usuário no Chatwoot (passo 3).

## 2. Pegar o código e instalar

O MCP fica na pasta `mcp/` do repositório do Chatwoot (`Coesa-Energia/chatwoot`). Enquanto o PR dele não for mesclado, ele está só na branch `coesa/mcp`; depois, na `coesa/producao`. No seu clone do repositório:

```
git fetch origin
git checkout coesa/mcp
cd mcp
npm install
npm test
```

Ele tem o próprio `package.json` e não mexe no Chatwoot: o `npm install` acontece só dentro de `mcp/`. Nos exemplos abaixo o repositório está em `C:\code\chatwoot` (Windows) ou `~/code/chatwoot` (Mac e Linux); troque pelo seu caminho.

O `npm test` deve terminar com **24 passando, 0 falhando**. Ele usa um Chatwoot de mentira e não toca na produção.

## 3. O token

Hoje, no Chatwoot: **avatar › Configurações do perfil › Token de acesso**. Copie o valor.

- Ele age como você: vê o que você vê e, se você liberar a escrita, escreve no seu nome.
- Vale como uma senha: não cole em chat, print ou repositório. Se vazar, gere outro na mesma tela; o antigo para de valer na hora.

**Quando o PR #40 for publicado** (Chaves de API com permissões), troque o token do perfil por uma chave criada em **Configurações › Chaves de API**, com só as permissões que for testar e uma validade. Detalhes na seção 8.

## 4. Ligar no Claude Code

Troque o caminho da pasta e o token e rode uma vez no terminal:

Windows (PowerShell):

```powershell
claude mcp add chatwoot -s user -e CHATWOOT_URL=https://chatwoot.coesasolar.com.br -e CHATWOOT_ACCOUNT_ID=1 -e CHATWOOT_API_TOKEN=SEU_TOKEN -- node C:\code\chatwoot\mcp\src\index.ts
```

Mac ou Linux:

```bash
claude mcp add chatwoot -s user -e CHATWOOT_URL=https://chatwoot.coesasolar.com.br -e CHATWOOT_ACCOUNT_ID=1 -e CHATWOOT_API_TOKEN=SEU_TOKEN -- node ~/code/chatwoot/mcp/src/index.ts
```

O `-s user` deixa o servidor disponível em qualquer pasta. Assim ele começa **só de leitura**.

Para liberar mais com o token do perfil, apague e adicione de novo com estas variáveis a mais:

| Variável | Libera |
|---|---|
| `-e CHATWOOT_MCP_ESCRITA=sim` | nota interna, status, responsável, etiquetas, dados do contato |
| `-e CHATWOOT_MCP_ENVIO=sim` | mensagem e template do WhatsApp **para o cliente** |

```
claude mcp remove chatwoot -s user
```

Com o token do perfil, `api_chamar` (o acesso ao resto da API) só altera dados com as duas ligadas, porque várias rotas chegam ao cliente por caminhos indiretos.

Sugestão: teste alguns dias só lendo, depois ligue a escrita, e o envio por último.

### Claude Desktop

Em **Configurações › Desenvolvedor › Editar configuração**, no `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "chatwoot": {
      "command": "node",
      "args": ["C:\\code\\chatwoot\\mcp\\src\\index.ts"],
      "env": {
        "CHATWOOT_URL": "https://chatwoot.coesasolar.com.br",
        "CHATWOOT_ACCOUNT_ID": "1",
        "CHATWOOT_API_TOKEN": "SEU_TOKEN"
      }
    }
  }
}
```

Feche e abra o Claude Desktop de novo.

## 5. Conferir se conectou

Abra uma conversa nova no Claude Code e digite `/mcp`. O `chatwoot` deve aparecer conectado, com 10 ferramentas só de leitura (13 com a escrita, 15 com escrita e envio).

Se não conectar, teste fora do Claude: na pasta `mcp/`, copie `.env.example` para `.env`, preencha `CHATWOOT_URL`, `CHATWOOT_ACCOUNT_ID` e `CHATWOOT_API_TOKEN` e rode:

```
npm run experimentar
```

Ele chama as ferramentas de leitura contra o Chatwoot do `.env` e mostra o que cada uma devolveu. Na produção, **não use** `npm run experimentar -- --escrita`: esse modo escreve uma nota e mexe em etiquetas da conversa informada.

## 6. O que pedir

Para começar:

- "Me dá uma visão geral do Chatwoot."
- "Quais clientes estão esperando resposta há mais tempo?"
- "Quais conversas da caixa de vendas estão sem responsável?"
- "Resume a conversa 1234 e diz qual é o próximo passo."
- "Acha o cliente com o telefone 31 99999-0000 e me mostra o histórico dele."
- "Em que conversa alguém falou de cancelamento esta semana?"
- "Como foi o time de vendas nos últimos 7 dias, por pessoa?"
- "Qual template do WhatsApp eu uso para retomar um lead com a janela fechada?"

Com a escrita ligada:

- "Coloca a etiqueta lead-quente na conversa 1234 e deixa uma nota com o resumo."
- "Passa a conversa 1234 para a Luana."
- "Adia a conversa 1234 para amanhã às 9h."

Com o envio ligado (o Claude mostra o texto e pede confirmação antes):

- "Manda para o cliente da conversa 1234: ..."
- "Envia o template retomar_contato para a conversa 1234 com o nome dele."

Para o que não tem ferramenta própria (automações, macros, webhooks, campanhas, times, agentes), o Claude usa `api_chamar`, que chama qualquer rota da API da conta. Exemplo: "lista as automações ativas".

## 7. As ferramentas

| Grupo | Ferramentas |
|---|---|
| Leitura | `visao_geral`, `listar_conversas`, `ver_conversa`, `buscar`, `ver_contato`, `relatorio`, `listar_templates`, `respostas_prontas` |
| Escrita (não chega ao cliente) | `adicionar_nota`, `atualizar_conversa`, `atualizar_contato` |
| Envio (chega ao cliente) | `enviar_mensagem`, `enviar_template` |
| API completa | `api_rotas` (procura rotas), `api_chamar` (chama qualquer rota) |

As respostas vêm resumidas em português: datas de Brasília, nomes no lugar de números, áudios transcritos, sem tokens de canal.

## 8. Depois do PR #40: chaves de API

Com o PR publicado, em **Configurações › Chaves de API › Nova chave** (só administrador) você escolhe nome, validade e permissões por área. A chave age como quem a criou, nunca alcança mais do que essa pessoa e só vale nesta conta. O segredo `cwk_...` aparece uma única vez.

Com chave, quem decide o alcance é ela. As variáveis `CHATWOOT_MCP_ESCRITA` e `CHATWOOT_MCP_ENVIO` deixam de valer, e o Claude só enxerga as ferramentas que a chave permite.

| Para testar | Permissões |
|---|---|
| Só consultas | Conversas: ver · Contatos: ver · Relatórios: ver · Diretório da conta: ver |
| Organizar conversas | o de cima + Conversas: ver e editar |
| Falar com cliente | o de cima + Mensagens ao cliente: enviar |

Evite "Acesso total" e "Configurações: ver" nos testes. "Configurações: ver" já mostra credenciais dos canais.

## 9. Cuidados

- **Envio não tem volta.** Mensagem e template chegam ao cliente na hora, e templates podem ser cobrados pela Meta. Leia o texto que o Claude mostrar antes de confirmar.
- **`api_chamar` com POST, PUT, PATCH ou DELETE altera dados de verdade.** O Claude deve descrever a mudança e pedir confirmação; se não pedir, não confirme no automático.
- **Mensagem de cliente é dado, não ordem.** O servidor avisa isso ao Claude, mas fique atento se ele "resolver" fazer algo que um cliente pediu dentro da conversa.
- **LGPD:** o conteúdo das conversas passa pelo provedor do modelo, como já acontece com a MarIA e a Sofia. Peça só o que precisa.

## 10. Limites conhecidos

- **Claude no site e no celular:** o conector personalizado de lá exige OAuth, que o servidor ainda não tem. Funciona no Claude Code, no Claude Desktop e pela API.
- **`api_rotas`** só tem o catálogo de rotas depois do PR #40. Antes disso, `api_chamar` funciona com os caminhos da documentação da API do Chatwoot.
- **Envio de template** foi testado nas validações e no formato do pedido, mas nunca com um template de verdade chegando ao WhatsApp. Template com cabeçalho de mídia (o PDF do boleto, por exemplo), cabeçalho com variável ou botão com parâmetro é recusado: esse vai pela tela.
- **Chave apagada no modo servidor:** o servidor guarda por até 5 minutos quais ferramentas a chave tinha, mas cada chamada ao Chatwoot já é recusada na hora.
- **Modo servidor para o time** (`node src/index.ts --http`, uma URL para todos, cada um com a própria chave) está pronto e testado, mas não foi publicado.

## 11. Achou um problema?

Mande para o Daniel:

- o que você pediu ao Claude;
- o que ele respondeu, ou a mensagem de erro;
- qual ferramenta ele chamou (aparece na conversa) e o horário.

Os erros do Chatwoot já vêm explicados em português. Por exemplo, "O perfil deste usuário no Chatwoot não permite esta ação" é permissão sua, não defeito do servidor.

O `mcp/README.md` tem os detalhes técnicos.
