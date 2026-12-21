class Api::V1::Accounts::ApiKeysController < Api::V1::Accounts::BaseController
  # Criar, listar e apagar chaves: só administradores, e só pela tela (uma chave não cria nem apaga chaves).
  before_action :check_admin_authorization?, only: [:index, :create, :destroy]

  def index
    render json: {
      payload: Current.account.api_keys.includes(:user).order(created_at: :desc).map { |key| serialize(key) },
      permissions: ApiKeys::Permissions::GROUPS
    }
  end

  def create
    key = Current.account.api_keys.create!(
      user: Current.user, name: permitted_params[:name], scopes: permitted_params[:scopes], expires_at: expires_at
    )
    # O único momento em que o segredo sai do servidor.
    render json: serialize(key).merge(token: key.token)
  end

  def destroy
    Current.account.api_keys.find(params[:id]).destroy!
    head :ok
  end

  # Quem está chamando e o que pode: integrações (o servidor MCP) leem aqui as permissões da própria chave.
  # Traz o nome das caixas que o usuário vê, sem as credenciais dos canais que a rota de caixas devolve.
  def current
    render json: {
      api_key: @api_key ? serialize(@api_key) : nil,
      scopes: @api_key ? @api_key.scopes : [ApiKeys::Permissions::ALL],
      user: { id: Current.user.id, name: Current.user.name, role: Current.account_user.role, permissions: Current.account_user.permissions },
      account: { id: Current.account.id, name: Current.account.name },
      inboxes: visible_inboxes
    }
  end

  # Todas as rotas da API da conta com a permissão que cada uma pede.
  def catalog
    render json: { payload: ApiKeys::Catalog.routes }
  end

  private

  def visible_inboxes
    Current.user.assigned_inboxes.where(account_id: Current.account.id).order(:name).map do |inbox|
      { id: inbox.id, name: inbox.name, channel_type: inbox.channel_type, phone_number: inbox.channel.try(:phone_number) }
    end
  end

  def serialize(key)
    key.slice(:id, :name, :scopes, :token_hint, :expires_at, :last_used_at, :created_at)
       .merge(expired: key.expired?, user: { id: key.user_id, name: key.user&.name })
  end

  def expires_at
    days = permitted_params[:expires_in_days].to_i
    days.positive? ? days.days.from_now : nil
  end

  def permitted_params
    params.require(:api_key).permit(:name, :expires_in_days, scopes: [])
  end
end
