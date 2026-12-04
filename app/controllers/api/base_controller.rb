class Api::BaseController < ApplicationController
  include AccessTokenAuthHelper
  # Raw API tokens must bypass DeviseTokenAuth's encoded dashboard bearer parsing.
  skip_before_action :set_current_user, if: :authenticate_by_access_token?
  respond_to :json
  before_action :authenticate_access_token!, if: :authenticate_by_access_token?
  before_action :validate_bot_access_token!, if: :authenticate_by_access_token?
  before_action :authenticate_user!, unless: :authenticate_by_access_token?

  private

  def check_authorization(model = nil)
    model ||= controller_name.classify.constantize

    authorize(model)
  end

  def check_admin_authorization?
    raise Pundit::NotAuthorizedError unless Current.account_user.administrator?
  end

  # Administrador, ou papel personalizado que tem a permissão informada.
  def check_admin_or_permission!(permission)
    account_user = Current.account_user
    raise Pundit::NotAuthorizedError unless account_user&.administrator? || account_user&.permissions&.include?(permission)
  end

  # Coesa: o responsável pela conversa não a tira de si (nem passa para outra pessoa) pela tela enquanto ela
  # não estiver finalizada. Podem transferir: administradores e perfis com conversation_reassign.
  # Integrações por token de API (ex.: a Sofia passando o lead para o vendedor) seguem livres.
  # Com conversation_transfer o responsável passa a conversa para outra pessoa (mas não a deixa sem responsável).
  def ensure_owner_keeps_conversation!(conversations, new_assignee_id)
    return if authenticate_by_access_token? || can_reassign_conversations? || allowed_handoff?(new_assignee_id)

    raise Pundit::NotAuthorizedError if Array(conversations).any? { |c| c.assignee_id == Current.user.id && !c.resolved? }
  end

  # Manter a si mesmo é sempre permitido; passar para outra pessoa exige conversation_transfer.
  def allowed_handoff?(new_assignee_id)
    return true if new_assignee_id.to_s == Current.user.id.to_s

    new_assignee_id.present? && Current.account_user.permissions.include?('conversation_transfer')
  end

  def can_reassign_conversations?
    account_user = Current.account_user
    account_user.nil? || account_user.administrator? || account_user.permissions.include?('conversation_reassign')
  end

  # Papel personalizado sem template_send não envia template do WhatsApp; agentes comuns seguem como antes.
  # A caixa pode proibir templates para todos (Configurações da caixa > "Permitir envio de templates").
  # Com o controle por grupos ligado, o template também precisa estar num grupo do usuário para a caixa.
  def ensure_template_send_allowed!(template_params, inbox)
    return if template_params.blank?

    raise Pundit::NotAuthorizedError if custom_role_without_template_send? || (inbox && !inbox.templates_enabled)

    access = TemplateGroups::Access.new(account: Current.account, account_user: Current.account_user, inbox: inbox)
    raise Pundit::NotAuthorizedError unless access.allowed?(template_params[:name])
  end

  def custom_role_without_template_send?
    permissions = Current.account_user&.permissions || []
    permissions.include?('custom_role') && permissions.exclude?('template_send')
  end
end
