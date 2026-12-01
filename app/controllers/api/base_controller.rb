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

  # Papel personalizado sem template_send não envia template do WhatsApp; agentes comuns seguem como antes.
  # Com o controle por grupos ligado, o template também precisa estar num grupo do usuário para a caixa.
  def ensure_template_send_allowed!(template_params, inbox)
    return if template_params.blank?

    permissions = Current.account_user&.permissions || []
    raise Pundit::NotAuthorizedError if permissions.include?('custom_role') && permissions.exclude?('template_send')

    access = TemplateGroups::Access.new(account: Current.account, account_user: Current.account_user, inbox: inbox)
    raise Pundit::NotAuthorizedError unless access.allowed?(template_params[:name])
  end
end
