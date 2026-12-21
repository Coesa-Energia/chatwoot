module AccessTokenAuthHelper
  BOT_ACCESSIBLE_ENDPOINTS = {
    'api/v1/accounts/conversations' => %w[show toggle_status toggle_typing_status toggle_priority create update custom_attributes],
    'api/v1/accounts/conversations/messages' => ['create'],
    'api/v1/accounts/conversations/assignments' => ['create'],
    'api/v1/accounts/conversations/labels' => %w[index create]
  }.freeze

  # Lookups an automation profile (account bot without webhook) needs to send templates, e.g. the billing system.
  # Only for bots owned by the account in the URL, never for global/platform bots that are merely connected to an inbox.
  ACCOUNT_BOT_ACCESSIBLE_ENDPOINTS = {
    'api/v1/accounts/contacts' => %w[search create],
    'api/v1/accounts/contacts/conversations' => ['index'],
    'api/v1/accounts/conversations' => ['index'],
    'api/v1/accounts/conversations/messages' => ['index']
  }.freeze

  def authenticate_by_access_token?
    legacy_access_token.present? || (!bearer_access_token.nil? && !dashboard_bearer_token?)
  end

  def ensure_access_token
    token = bearer_access_token || legacy_access_token
    @access_token = AccessToken.find_by(token: token) if token.present?
  end

  def legacy_access_token
    request.headers[:api_access_token] || request.headers[:HTTP_API_ACCESS_TOKEN]
  end

  # TODO: Use request.bearer_token once we upgrade to a Rails version that provides it.
  def bearer_access_token
    scheme, token = request.authorization.to_s.split(' ', 2)
    # An empty credential must not fall back to another authentication method.
    token.to_s if scheme&.casecmp?('Bearer')
  end

  # Our dashboard UI uses DeviseTokenAuth, which can send login credentials in the Bearer header.
  # Let DeviseTokenAuth handle those credentials instead of treating them as API tokens.
  def dashboard_bearer_token?
    return false unless respond_to?(:decode_bearer_token, true)

    credentials = decode_bearer_token(request.authorization)
    credentials.is_a?(Hash) && credentials.values_at('uid', 'client', 'access-token').all?(&:present?)
  end

  def authenticate_access_token!
    ensure_access_token
    return authenticate_api_key! if @access_token.blank?

    # NOTE: This ensures that current_user is set and available for the rest of the controller actions
    @resource = @access_token.owner
    Current.user = @resource if allowed_current_user_type?(@resource)
  end

  # Chave de API (Configurações > Chaves de API): age como o usuário que a criou, só na conta dela e só no
  # que as permissões da chave liberam. As permissões do próprio usuário continuam valendo por cima.
  def authenticate_api_key!
    @api_key = ApiKey.authenticate(bearer_access_token || legacy_access_token)
    return render_unauthorized('Invalid Access Token') if @api_key.blank?

    @resource = @api_key.user
    Current.user = @resource
    enforce_api_key_permissions!
  end

  def enforce_api_key_permissions!
    required = ApiKeys::Permissions.required(controller: params[:controller], action: params[:action],
                                             read: request.get? || request.head?, params: params)
    return render_api_key_forbidden('This endpoint is not available to API keys') if required.nil? || api_key_outside_account?

    missing = required.reject { |scope| @api_key.allows?(scope) }
    return render_api_key_forbidden("This API key is missing the permission: #{missing.join(', ')}", missing) if missing.any?

    @api_key.touch_last_used
  end

  def api_key_outside_account?
    account_id = params[:controller].match?(%r{\Aapi/v\d/accounts\z}) ? params[:id] : params[:account_id]
    account_id.present? && account_id.to_s != @api_key.account_id.to_s
  end

  def render_api_key_forbidden(message, missing = [])
    render json: { error: message, missing_permissions: missing }, status: :forbidden
  end

  def allowed_current_user_type?(resource)
    return true if resource.is_a?(User)
    return true if resource.is_a?(AgentBot)

    false
  end

  def validate_bot_access_token!
    return if Current.user.is_a?(User)
    return if @resource.is_a?(AgentBot) && agent_bot_accessible?

    render_unauthorized('Access to this endpoint is not authorized for bots')
  end

  def agent_bot_accessible?
    return true if BOT_ACCESSIBLE_ENDPOINTS.fetch(params[:controller], []).include?(params[:action])

    account_owned_bot? && ACCOUNT_BOT_ACCESSIBLE_ENDPOINTS.fetch(params[:controller], []).include?(params[:action])
  end

  def account_owned_bot?
    @resource.account_id.present? && @resource.account_id.to_s == params[:account_id].to_s
  end
end
