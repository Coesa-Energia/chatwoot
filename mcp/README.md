# Chatwoot MCP (COESA)

Servidor MCP do Chatwoot da COESA. Liga um assistente de IA (Claude Code, Claude Desktop ou qualquer cliente MCP) ao Chatwoot inteiro: conversas, contatos, relatórios, base de conhecimento, campanhas, configurações. **O que ele alcança é decidido pela chave de API** que você cria no Chatwoot (Configurações › Chaves de API), escolhendo as permissões.

É uma camada fina sobre a API do Chatwoot: não tem banco, não guarda nada e não muda o Chatwoot. Roda direto em Node 22.18+ (sem build). Mora em `mcp/` dentro do repositório do Chatwoot para andar junto com a API que ele usa, mas é um pacote à parte: os comandos rodam dentro de `mcp/` e nada daqui entra no build nem na imagem do Chatwoot.

Como usar e testar, passo a passo: [GUIA_DE_USO.md](GUIA_DE_USO.md).

```
cd mcp
npm install
npm test               # regras, com um Chatwoot de mentira
npm run typecheck
npm run experimentar   # chama as ferramentas de leitura contra o Chatwoot do .env
```

## Como funciona

O assistente não chama a API crua. Ele enxerga poucas ferramentas, pensadas pelo que o time pergunta, e cada uma devolve um resumo curto em português (datas de Brasília, nomes no lugar de ids, transcrição dos áudios, sem tokens de caixa nem URLs assinadas).

Quem age é sempre **a pessoa que criou a chave**: o Chatwoot aplica o perfil de permissão dela (quem só vê as próprias conversas continua vendo só elas), o que for escrito sai no nome dela, e a chave ainda restringe por cima. O servidor pergunta ao Chatwoot o que a chave alcança e **só oferece ao assistente as ferramentas que ela permite**.

## Chaves de API e permissões

No Chatwoot, **Configurações › Chaves de API › Nova chave** (só administradores): nome, validade e as permissões por área. O segredo (`cwk_...`) aparece uma única vez. Uma chave por integração: apagar uma não derruba as outras.

| Permissão | Libera | Ferramentas do MCP |
|---|---|---|
| Conversas: ver | Ler conversas e mensagens | `listar_conversas`, `ver_conversa`, `buscar` |
| Conversas: ver e editar | Status, responsável, etiquetas, nota interna | `adicionar_nota`, `atualizar_conversa` |
| Mensagens ao cliente: enviar | Mensagem e template que o cliente recebe | `enviar_mensagem`, `enviar_template` |
| Contatos: ver / ver e editar | Fichas, empresas, anotações | `ver_contato`, `buscar` / `atualizar_contato` |
| Relatórios: ver | Relatórios, avaliações, SLA, auditoria | `relatorio` |
| Base de conhecimento | Portais e artigos (wiki interna) | `buscar` (artigos) |
| Diretório da conta: ver | Nomes de pessoas, times, etiquetas, respostas prontas, templates | `listar_templates`, `respostas_prontas` |
| Campanhas, Ligações, IA, Configurações | O resto da API | `api_rotas` + `api_chamar` |
| Acesso total | Tudo o que a pessoa pode, inclusive o que surgir depois | todas |

Regras fixas, com qualquer permissão: a chave só vale na conta em que foi criada, não cria nem apaga outras chaves, não mexe no perfil (senha, token) do usuário e não entra como outra pessoa.

O token antigo do perfil (**Perfil › Token de acesso**) continua funcionando e não tem permissões próprias: com ele valem as travas `CHATWOOT_MCP_ESCRITA` e `CHATWOOT_MCP_ENVIO` do servidor, desligadas por padrão. É o caminho num Chatwoot que ainda não tem a tela de Chaves de API; nele `api_chamar` funciona, mas `api_rotas` não tem o catálogo. Com esse token, `api_chamar` só altera dados com as duas travas ligadas, porque várias rotas chegam ao cliente por caminhos indiretos.

## Ferramentas

Leitura:

| Ferramenta | Para quê |
|---|---|
| `visao_geral` | Quem sou, caixas, times, pessoas, etiquetas e a situação agora. É onde o assistente descobre os ids. |
| `listar_conversas` | Conversas por status, responsável, caixa, time, etiqueta, não lidas, cliente aguardando. |
| `ver_conversa` | Uma conversa inteira: contato, responsável, janela de 24h e as mensagens com quem falou, notas e áudios transcritos. |
| `buscar` | Texto em contatos, conversas, mensagens e artigos (wiki interna e central de ajuda). |
| `ver_contato` | Ficha do contato, anotações e o histórico de conversas. Aceita id ou nome/telefone/e-mail. |
| `relatorio` | Situação agora, resumo do período comparado ao anterior, e números por atendente, caixa, time ou etiqueta. |
| `listar_templates` | Templates aprovados de uma caixa do WhatsApp, com o texto e as variáveis. |
| `respostas_prontas` | As respostas prontas que o usuário pode ver. |

Escrita (nada disso chega ao cliente):

| Ferramenta | Para quê |
|---|---|
| `adicionar_nota` | Nota interna na conversa. |
| `atualizar_conversa` | Status (abrir, resolver, adiar, devolver ao robô), prioridade, responsável, time e etiquetas. |
| `atualizar_contato` | Nome, e-mail, telefone, atributos e anotação na ficha. |

Envio (chega ao cliente, não tem como desfazer):

| Ferramenta | Para quê |
|---|---|
| `enviar_mensagem` | Texto na conversa. Recusa se a janela de 24h do WhatsApp estiver fechada. |
| `enviar_template` | Template aprovado, em conversa existente ou abrindo uma nova com um contato. Confere o template e as variáveis antes. Template com cabeçalho de mídia ou variável, ou botão com parâmetro, é recusado: envie pela tela. |

API completa (tudo o que o Chatwoot faz e não tem ferramenta própria):

| Ferramenta | Para quê |
|---|---|
| `api_rotas` | Procura no catálogo de todas as rotas da API da conta (gerado pelo próprio Chatwoot, sempre atual, com as rotas do fork) e diz quais a chave alcança. |
| `api_chamar` | Chama qualquer rota da conta: automações, macros, webhooks, campanhas, caixas, agentes, times, SLA, artigos, ligações, IA. Alterar e apagar dependem das permissões da chave. Credenciais vêm ocultas na resposta. |

As ferramentas específicas existem porque devolvem um resumo curto e certo para as perguntas do dia a dia; as duas genéricas cobrem o resto sem encher o contexto do assistente com centenas de ferramentas.

## Configuração

Variáveis em `.env.example`. As que importam:

- `CHATWOOT_URL` e `CHATWOOT_ACCOUNT_ID`: o endereço e o número da conta.
- `CHATWOOT_API_TOKEN`: a chave de API (`cwk_...`). Só no modo local.
- `CHATWOOT_MCP_ESCRITA` e `CHATWOOT_MCP_ENVIO`: só valem para o token antigo do perfil. Com chave de API, quem manda é a chave.

A chave não vai para o git, para o chat nem para print de tela. Vazou ou não usa mais: apague em **Configurações › Chaves de API** (para de valer na hora) e crie outra.

## Ligar no Claude

### Modo local (recomendado para começar)

O servidor roda na sua máquina, iniciado pelo próprio Claude, e o token fica só nela.

Claude Code (`-s user` deixa o servidor disponível em qualquer pasta; sem ele, só na pasta atual):

```
claude mcp add chatwoot -s user --env CHATWOOT_URL=https://seu-chatwoot --env CHATWOOT_ACCOUNT_ID=1 --env CHATWOOT_API_TOKEN=seu-token -- node C:\caminho\do\chatwoot\mcp\src\index.ts
```

Claude Desktop, em `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "chatwoot": {
      "command": "node",
      "args": ["C:\\caminho\\do\\chatwoot\\mcp\\src\\index.ts"],
      "env": { "CHATWOOT_URL": "https://seu-chatwoot", "CHATWOOT_ACCOUNT_ID": "1", "CHATWOOT_API_TOKEN": "seu-token" }
    }
  }
}
```

### Modo http (um servidor para o time)

`node src/index.ts --http` sobe em `/mcp` (e `/health`). Não existe token fixo no servidor: cada pessoa manda **a própria** chave de API em `Authorization: Bearer <chave>`, o servidor confere no Chatwoot se ela vale e o que alcança, e atende com as permissões dela.

```
claude mcp add --transport http chatwoot -s user https://endereco-do-servidor/mcp --header "Authorization: Bearer seu-token"
```

Depois de adicionar, abra uma conversa nova no Claude: `/mcp` mostra se o `chatwoot` conectou e quantas ferramentas ele tem. Para testar, pergunte algo como "quais clientes estão esperando resposta há mais tempo?" ou "resume a conversa 1234".

Publicado (Railway, por exemplo): `HOST=0.0.0.0`, `MCP_HOSTS_PERMITIDOS=<domínio público>`, sempre atrás de HTTPS, comando de início `node src/index.ts --http` e checagem de saúde em `/health`. Nenhum segredo fica nas variáveis do serviço.

Limite conhecido: é autenticação por token no cabeçalho, não o fluxo OAuth completo da especificação do MCP. Funciona com Claude Code, Claude Desktop, a API da Anthropic e ferramentas como n8n. O conector personalizado do claude.ai (site e celular) exige OAuth e ainda não entra aqui.

## Segurança

- O alcance vem da chave de API, conferido pelo Chatwoot a cada chamada (o MCP não consegue passar por cima). Dê a cada integração só o que ela precisa e uma validade.
- Credenciais (tokens de canal, segredos de webhook, senhas) são ocultadas nas respostas de `api_chamar`, mesmo quando a chave pode lê-las.
- As ferramentas declaram o risco ao cliente MCP (só leitura, escrita, envio irreversível), para ele pedir confirmação no envio.
- O conteúdo de mensagens de clientes é tratado como dado, e as instruções do servidor dizem isso ao modelo. Mesmo assim, com envio ligado, confira o que vai sair.
- Dados de clientes passam pelo provedor do modelo que estiver conectado. Vale a mesma regra de LGPD que já vale para a MarIA e a Sofia.
- O servidor registra na saída de erro só o nome da ferramenta e o tempo, nunca o conteúdo.
- No modo http: chave conferida a cada 5 minutos, limite de tentativas recusadas por IP e validação de `Host` e `Origin`.

## Código

| Arquivo | O que tem |
|---|---|
| `src/index.ts` | Escolhe o modo (local ou http). |
| `src/config.ts` | Lê e confere as variáveis. |
| `src/chatwoot.ts` | Cliente da API e a tradução dos erros. |
| `src/contexto.ts` | O que a chave alcança e o que é guardado por 5 minutos (caixas, pessoas, times, etiquetas, catálogo). |
| `src/formato.ts` | Enxuga as respostas da API. |
| `src/ferramentas.ts` | As ferramentas. |
| `src/http.ts` | Modo http: autenticação por pessoa. |

SDK oficial `@modelcontextprotocol/server` 2.x (especificação de 28/07/2026, sem sessão; atende também clientes da especificação anterior).
