# O que cada chave de API pode alcançar. Uma permissão é "área:nível"; escrever inclui ler.
# A regra vale por cima das permissões do usuário dono da chave: a chave nunca alcança mais do que ele.
module ApiKeys::Permissions
  ALL = '*'.freeze

  GROUPS = {
    'conversations' => %w[read write],
    'messages' => %w[send],
    'contacts' => %w[read write],
    'reports' => %w[read write],
    'knowledge_base' => %w[read write],
    'campaigns' => %w[read write],
    'calls' => %w[read write],
    'ai' => %w[read write],
    'workspace' => %w[read],
    'settings' => %w[read write]
  }.freeze
  SCOPES = (GROUPS.flat_map { |group, levels| levels.map { |level| "#{group}:#{level}" } } + [ALL]).freeze

  ACCOUNT_API = %r{\Aapi/v\d/accounts(?:/|\z)}
  # Nunca por chave de API, nem com acesso total: criar ou apagar chaves e entrar no lugar de outra pessoa.
  FORBIDDEN = {
    '' => %w[create], 'api_keys' => %w[index create destroy], 'agents' => %w[impersonation_link],
    'coesa_guia_tokens' => %w[show verificar]
  }.freeze
  # Toda chave pode se identificar (o MCP lê aqui o que ela pode fazer).
  OPEN = { 'api_keys' => %w[current catalog] }.freeze
  # Rotas que chegam ao cliente (ou levam a conversa para fora) sem passar pela criação de mensagem.
  SENDS = {
    'conversations' => { 'transcript' => %w[conversations:read messages:send] },
    'conversations/contact_info_requests' => { 'create' => %w[messages:send] },
    'macros' => { 'execute' => %w[conversations:write messages:send] }
  }.freeze

  AREAS = [
    [%r{\A(contacts/calls|calls|whatsapp_calls|conference|inboxes/call_\w+)\z}, 'calls'],
    [%r{\A(conversations|bulk_actions|custom_filters|notifications|notification_settings|upload)(/|\z)}, 'conversations'],
    [%r{\A(contacts|companies|contact_inboxes|actions/contact_merges|data_imports)(/|\z)}, 'contacts'],
    [/\A(reports|summary_reports|live_reports|year_in_reviews|csat_survey_responses|applied_slas|reporting_events|
         audio_transcription_usages|audit_logs)\z/x, 'reports'],
    [%r{\A(portals|categories|articles)(/|\z)}, 'knowledge_base'],
    [%r{\Acampaigns(/|\z)}, 'campaigns'],
    [%r{\Acaptain/}, 'ai']
  ].freeze
  # Estrutura da conta sem segredos: quem só atende conversas precisa ler, mas mudar é configuração.
  WORKSPACE = %w[agents teams team_members inbox_members labels canned_responses custom_attribute_definitions assignable_agents].freeze
  # As caixas guardam credenciais dos canais (ficam em settings); estas duas leituras não mostram nenhuma.
  WORKSPACE_INBOX_ACTIONS = %w[message_templates assignable_agents].freeze
  SEARCH_AREAS = { 'contacts' => 'contacts', 'articles' => 'knowledge_base' }.freeze

  module_function

  def granted?(scopes, required)
    return true if scopes.include?(ALL) || scopes.include?(required)

    group, level = required.split(':')
    return false unless level == 'read'

    scopes.include?("#{group}:write") || (group == 'workspace' && scopes.intersect?(%w[settings:read settings:write]))
  end

  # As permissões que a rota exige (lista vazia: qualquer chave), ou nil quando chaves de API não entram.
  def required(controller:, action:, read:, params: {})
    # Fora da conta (perfil, inscrições de notificação) nada: o perfil devolve o token do próprio usuário,
    # que tem acesso total e não expira. Para se identificar a chave usa api_keys/current.
    return unless controller.match?(ACCOUNT_API)

    resource = controller.sub(ACCOUNT_API, '')
    action = action.to_s
    return if FORBIDDEN.fetch(resource, []).include?(action)
    return [] if OPEN.fetch(resource, []).include?(action)

    # Filtros são consultas feitas por POST.
    account_route(resource, action, read || action == 'filter', params)
  end

  def account_route(resource, action, read, params)
    special(resource, action, read, params) || ["#{area(resource, action, read)}:#{read ? 'read' : 'write'}"]
  end

  def special(resource, action, read, params)
    return SENDS.dig(resource, action) if !read && SENDS.dig(resource, action)
    return message(action, read, params) if resource == 'conversations/messages'
    return search_scopes(action) if resource == 'search'

    by_payload("#{resource}##{action}", params)
  end

  # A busca geral (index) devolve conversas, mensagens, contatos e artigos juntos: pede as três leituras.
  def search_scopes(action)
    return %w[conversations:read contacts:read knowledge_base:read] if action == 'index'

    ["#{SEARCH_AREAS[action] || 'conversations'}:read"]
  end

  # A mesma rota pede permissões diferentes conforme o que vai no corpo.
  def by_payload(route, params)
    case route
    # Conversa nova com mensagem já chega ao cliente.
    when 'conversations#create' then %w[conversations:write messages:send] if params[:message].present?
    # Ação em massa de contatos (inclusive apagar) é coisa de contatos, não de conversas.
    when 'bulk_actions#create' then ['contacts:write'] if params[:type].to_s.casecmp?('contact')
    end
  end

  # Nota interna é escrita na conversa; o que chega ao cliente (mensagem, reenvio, reação) pede messages:send.
  def message(action, read, params)
    return ['conversations:read'] if read
    return ['messages:send'] if %w[retry react].include?(action)
    return ['conversations:write'] unless action == 'create'

    [ActiveModel::Type::Boolean.new.cast(params[:private]) ? 'conversations:write' : 'messages:send']
  end

  def area(resource, action, read)
    return 'workspace' if read && workspace?(resource, action)

    AREAS.find { |pattern, _| resource.match?(pattern) }&.last || 'settings'
  end

  # A conta em si (resource vazio), o diretório e as duas leituras de caixa sem credenciais.
  def workspace?(resource, action)
    resource.blank? || WORKSPACE.include?(resource) || (resource == 'inboxes' && WORKSPACE_INBOX_ACTIONS.include?(action))
  end
end
