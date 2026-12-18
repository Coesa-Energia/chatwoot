class Api::V1::Accounts::LabelsController < Api::V1::Accounts::BaseController
  before_action :fetch_label, except: [:index, :create]
  before_action :check_authorization
  before_action :ensure_own_team_label, except: [:index]

  def index
    @labels = policy_scope(Current.account.labels)
    # Quem não gerencia todas as etiquetas vê as globais e as dos próprios times.
    @labels = @labels.visible_to_teams(own_team_ids) unless manages_all_labels?
  end

  def show; end

  def create
    @label = Current.account.labels.create!(permitted_params)
  end

  def update
    @label.update!(permitted_params)
  end

  def destroy
    label_title = @label.title
    account_id = Current.account.id
    label_deleted_at = Time.current

    @label.destroy!
    Labels::RemoveAssociationsJob.perform_later(
      label_title: label_title,
      account_id: account_id,
      label_deleted_at: label_deleted_at
    )
    head :ok
  end

  private

  def fetch_label
    @label = Current.account.labels.find(params[:id])
  end

  # Não administradores que podem gerenciar etiquetas (papel com label_manage)
  # só mexem nas etiquetas dos próprios times, e toda etiqueta que criam tem time.
  def ensure_own_team_label
    return if manages_all_labels?

    raise Pundit::NotAuthorizedError if @label && own_team_ids.exclude?(@label.team_id)
    raise Pundit::NotAuthorizedError if team_param_given? && own_team_ids.exclude?(params.dig(:label, :team_id).to_i)
  end

  # Ao criar o time é obrigatório; ao editar, só confere se ele vier.
  def team_param_given?
    action_name == 'create' || params[:label]&.key?(:team_id)
  end

  # Administrador ou papel com label_manage_all: todas as etiquetas, inclusive as globais.
  def manages_all_labels?
    return true if Current.account_user.administrator?

    Current.account_user.custom_role&.permissions&.include?('label_manage_all') || false
  end

  def own_team_ids
    @own_team_ids ||= Current.user.teams.where(account_id: Current.account.id).pluck(:id)
  end

  def permitted_params
    params.require(:label).permit(:title, :description, :color, :show_on_sidebar, :team_id)
  end
end
