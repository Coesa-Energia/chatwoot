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
  FORBIDDEN = { '' => %w[create], 'api_keys' => %w[index create destroy], 'agents' => %w[impersonation_link] }.freeze
  # Toda chave pode se identificar (o MCP lê aqui o que ela pode fazer).
  OPEN = { 'api_keys' => %w[current catalog] }.freeze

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
    return profile(controller, action) unless controller.match?(ACCOUNT_API)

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

  # Fora da conta a chave só enxerga o próprio perfil; trocar senha ou token do usuário fica de fora.
  def profile(controller, action)
    [] if controller == 'api/v1/profiles' && action.to_s == 'show'
  end

  def special(resource, action, read, params)
    case resource
    when 'conversations/messages' then message(action, read, params)
    when 'conversations' then %w[conversations:write messages:send] if action == 'create' && params[:message].present?
    when 'search' then ["#{SEARCH_AREAS[action] || 'conversations'}:read"]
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
