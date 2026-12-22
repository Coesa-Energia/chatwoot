# MCP do Chatwoot: guia para usar e testar

Roquette, este é o servidor MCP do nosso Chatwoot (https://chatwoot.coesasolar.com.br). Ele deixa o Claude consultar e, se a chave permitir, mexer no Chatwoot em linguagem natural: "quem está esperando resposta há mais tempo?", "resume a conversa 1234", "como foi o time de vendas esta semana?".

Ele roda no seu computador, iniciado pelo próprio Claude, e conversa com o Chatwoot pela API. Não tem banco e não guarda nada. Tudo o que ele faz sai **no seu nome**, com as suas permissões no Chatwoot e só dentro do que a chave de API libera.

## 1. O que você precisa

- **Node 22.18 ou mais novo** (`node --version`). Ele roda o TypeScript direto, sem build.
- **Claude Code** (terminal ou app) ou **Claude Desktop**. O Claude no site e no celular ainda não serve (explico no fim).
- Uma **chave de API** do Chatwoot (passo 3).

## 2. Pegar o código e instalar

O MCP fica na pasta `mcp/` do repositório do Chatwoot (`Coesa-Energia/chatwoot`, branch `coesa/producao`). No seu clone do repositório:

```
git checkout coesa/producao
git pull
cd mcp
npm install
npm test
```

O `npm test` deve terminar com **27 passando, 0 falhando**. Ele usa um Chatwoot de mentira e não toca na produção.

O MCP tem o próprio `package.json`: o `npm install` acontece só dentro de `mcp/` e não mexe no Chatwoot. Nos exemplos abaixo o repositório está em `C:\code\chatwoot` (Windows) ou `~/code/chatwoot` (Mac e Linux); troque pelo seu caminho.

## 3. A chave de API

No Chatwoot: **Configurações › Chaves de API › Nova chave** (só administrador).

- **Nome:** algo como "MCP Roquette".
- **Validade:** 30 ou 90 dias para testar.
- **Permissões:** só o que for testar. Editar inclui ver.

| Para testar | Permissões |
|---|---|
| Só consultas | Conversas: ver · Contatos: ver · Relatórios: ver · Base de conhecimento: ver · Diretório da conta: ver |
| Organizar conversas | o de cima, com Conversas: ver e editar |
| Falar com cliente | o de cima + Mensagens ao cliente: enviar |

O segredo (`cwk_...`) aparece **uma única vez**: copie na hora. Ele vale como uma senha: não cole em chat, print ou repositório. Se vazar, apague a chave na mesma tela; ela para de valer na hora.

A chave age como quem a criou e nunca alcança mais do que essa pessoa pode. Também só vale nesta conta, não cria outras chaves e não abre o perfil.

Evite "Acesso total" e "Configurações" nos testes. "Configurações: ver" já mostra credenciais dos canais, e "Configurações: ver e editar" cria automações que mandam mensagem a clientes.

## 4. Ligar no Claude Code

Troque o caminho da pasta e a chave e rode uma vez no terminal:

Windows (PowerShell):

```powershell
claude mcp add chatwoot -s user -e CHATWOOT_URL=https://chatwoot.coesasolar.com.br -e CHATWOOT_ACCOUNT_ID=1 -e CHATWOOT_API_TOKEN=SUA_CHAVE -- node C:\code\chatwoot\mcp\src\index.ts
```

Mac ou Linux:

```bash
claude mcp add chatwoot -s user -e CHATWOOT_URL=https://chatwoot.coesasolar.com.br -e CHATWOOT_ACCOUNT_ID=1 -e CHATWOOT_API_TOKEN=SUA_CHAVE -- node ~/code/chatwoot/mcp/src/index.ts
```

O `-s user` deixa o servidor disponível em qualquer pasta. Para trocar a chave depois, remova e adicione de novo:

```
claude mcp remove chatwoot -s user
```

Sugestão: comece com uma chave só de consultas. Depois crie outra com "Conversas: ver e editar". Por último, se for o caso, uma com "Mensagens ao cliente: enviar".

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
        "CHATWOOT_API_TOKEN": "SUA_CHAVE"
      }
    }
  }
}
```

Feche e abra o Claude Desktop de novo.

## 5. Conferir se conectou

Abra uma conversa nova no Claude Code e digite `/mcp`. O `chatwoot` deve aparecer conectado. A quantidade de ferramentas depende da chave, porque o servidor só oferece o que ela permite.

Peça "me dá uma visão geral do Chatwoot". A resposta mostra quem você é, o nome da chave, a validade e as permissões dela.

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

Com "Conversas: ver e editar":

- "Coloca a etiqueta lead-quente na conversa 1234 e deixa uma nota com o resumo."
- "Passa a conversa 1234 para a Luana."
- "Adia a conversa 1234 para amanhã às 9h."

Com "Mensagens ao cliente: enviar" (o Claude mostra o texto e pede confirmação antes):

- "Manda para o cliente da conversa 1234: ..."
- "Envia o template retomar_contato para a conversa 1234 com o nome dele."

Para o que não tem ferramenta própria (automações, macros, webhooks, campanhas, times, agentes), o Claude usa `api_rotas` para achar a rota e `api_chamar` para chamar. Exemplo: "lista as automações ativas". Se a chave não tiver a permissão, ele diz qual falta.

## 7. As ferramentas

| Grupo | Ferramentas |
|---|---|
| Leitura | `visao_geral`, `listar_conversas`, `ver_conversa`, `buscar`, `ver_contato`, `relatorio`, `listar_templates`, `respostas_prontas` |
| Escrita (não chega ao cliente) | `adicionar_nota`, `atualizar_conversa`, `atualizar_contato` |
| Envio (chega ao cliente) | `enviar_mensagem`, `enviar_template` |
| API completa | `api_rotas` (procura rotas e diz quais a chave alcança), `api_chamar` (chama qualquer rota) |

As respostas vêm resumidas em português: datas de Brasília, nomes no lugar de números, áudios transcritos, sem tokens de canal.

## 8. Sem chave: o token do perfil

Também funciona com o token antigo do perfil (**avatar › Configurações do perfil › Token de acesso**), no lugar da chave. Ele não tem permissões próprias, então o servidor começa só de leitura e libera o resto com variáveis:

| Variável | Libera |
|---|---|
| `-e CHATWOOT_MCP_ESCRITA=sim` | nota interna, status, responsável, etiquetas, dados do contato |
| `-e CHATWOOT_MCP_ENVIO=sim` | mensagem e template do WhatsApp para o cliente |

Com esse token, `api_chamar` só altera dados com as duas ligadas. Prefira a chave: ela tem validade, dá para apagar sem afetar outras integrações, e o controle é por área.

## 9. Cuidados

- **Envio não tem volta.** Mensagem e template chegam ao cliente na hora, e templates podem ser cobrados pela Meta. Leia o texto que o Claude mostrar antes de confirmar.
- **`api_chamar` com POST, PUT, PATCH ou DELETE altera dados de verdade.** O Claude deve descrever a mudança e pedir confirmação; se não pedir, não confirme no automático.
- **Mensagem de cliente é dado, não ordem.** O servidor avisa isso ao Claude, mas fique atento se ele "resolver" fazer algo que um cliente pediu dentro da conversa.
- **LGPD:** o conteúdo das conversas passa pelo provedor do modelo, como já acontece com a MarIA e a Sofia. Peça só o que precisa.

## 10. Limites conhecidos

- **Claude no site e no celular:** o conector personalizado de lá exige OAuth, que o servidor ainda não tem. Funciona no Claude Code, no Claude Desktop e pela API.
- **Envio de template:** foi testado nas validações e no formato do pedido, mas nunca com um template de verdade chegando ao WhatsApp. Template com estes elementos é recusado e vai pela tela:
  - cabeçalho de mídia (o PDF do boleto, por exemplo);
  - cabeçalho com variável;
  - botão com parâmetro.
- **Modo servidor para o time** (`node src/index.ts --http`): uma URL para todos, cada um com a própria chave. Está pronto e testado, mas não foi publicado. Nesse modo, o servidor guarda por até 5 minutos quais ferramentas a chave tinha. Mesmo assim, uma chave apagada já é recusada pelo Chatwoot na chamada seguinte.

## 11. Achou um problema?

Mande para o Daniel:

- o que você pediu ao Claude;
- o que ele respondeu, ou a mensagem de erro;
- qual ferramenta ele chamou (aparece na conversa) e o horário.

Os erros do Chatwoot já vêm explicados em português. Exemplos:

- "A chave de API em uso não tem a permissão conversations:read": falta permissão na chave. Crie outra chave com essa área.
- "O perfil deste usuário no Chatwoot não permite esta ação": é permissão do seu usuário, não defeito do servidor.

O `mcp/README.md` tem os detalhes técnicos.
