class Api::V1::Accounts::TemplateGroupsController < Api::V1::Accounts::BaseController
  before_action :check_authorization
  before_action :fetch_template_group, only: [:update, :destroy]

  def index
    render json: payload
  end

  def create
    group = Current.account.template_groups.create!(permitted_params)
    render json: group
  end

  def update
    @template_group.update!(permitted_params)
    render json: @template_group
  end

  def destroy
    @template_group.destroy!
    head :ok
  end

  # Liga/desliga o controle por grupos na conta (desligado = todos veem todos os templates).
  def enforcement
    Current.account.update!(template_groups_enforced: ActiveModel::Type::Boolean.new.cast(params[:enabled]) == true)
    Current.account.update_cache_key('inbox')
    render json: payload
  end

  private

  def payload
    {
      enforced: ActiveModel::Type::Boolean.new.cast(Current.account.template_groups_enforced) == true,
      payload: Current.account.template_groups.order(:name)
    }
  end

  def fetch_template_group
    @template_group = Current.account.template_groups.find(params[:id])
  end

  def permitted_params
    params.require(:template_group).permit(:name, :description, team_ids: [], inbox_ids: [], template_names: [], name_prefixes: [])
  end
end
