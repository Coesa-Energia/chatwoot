class Api::V1::Accounts::CannedResponsesController < Api::V1::Accounts::BaseController
  # agents may create (for their own team) but only admins
  # (or a custom role with canned_response_manage) edit/delete
  before_action -> { check_admin_or_permission!('canned_response_manage') }, only: [:update, :destroy]
  before_action :fetch_canned_response, only: [:update, :destroy]

  def index
    render json: canned_responses
  end

  def create
    @canned_response = Current.account.canned_responses.new(canned_response_params.merge(team_id: team_id_for_create))
    @canned_response.save!
    render json: @canned_response
  end

  def update
    attributes = canned_response_params
    # Só administrador troca o time de uma resposta.
    attributes = attributes.except(:team_id) unless Current.account_user.administrator?
    @canned_response.update!(attributes)
    render json: @canned_response
  end

  def destroy
    @canned_response.destroy!
    head :ok
  end

  private

  def fetch_canned_response
    @canned_response = visible_canned_responses.find(params[:id])
  end

  def canned_response_params
    params.require(:canned_response).permit(:short_code, :content, :team_id)
  end

  # A resposta fica no time de quem criou (o primeiro, se não vier escolhido); quem não tem time cria para todos.
  # Só administrador pode mandar team_id vazio para deixá-la visível a todos mesmo tendo time.
  def team_id_for_create
    team_id = canned_response_params[:team_id].presence
    return team_id if Current.account_user.administrator? && canned_response_params.key?(:team_id)
    raise Pundit::NotAuthorizedError if team_id && own_team_ids.exclude?(team_id.to_i)

    team_id || own_team_ids.first
  end

  def own_team_ids
    @own_team_ids ||= Current.user.teams.where(account_id: Current.account.id).order(:id).pluck(:id)
  end

  # Administradores veem todas; os demais, as sem time e as dos próprios times.
  def visible_canned_responses
    return Current.account.canned_responses if Current.account_user.administrator?

    Current.account.canned_responses.visible_to_teams(own_team_ids)
  end

  def canned_responses
    if params[:search]
      search = params[:search].delete("\0")
      visible_canned_responses
        .where('short_code ILIKE :search OR content ILIKE :search', search: "%#{search}%")
        .order_by_search(search)

    else
      visible_canned_responses
    end
  end
end
