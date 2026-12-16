class PortalPolicy < ApplicationPolicy
  # Quem edita a Central de Ajuda vê todos os portais; os demais, só os que podem ler.
  class Scope < ApplicationPolicy::Scope
    def resolve
      return scope.none if account_user.nil?
      return scope if ArticlePolicy.new(user_context, Article).update?

      scope.readable_by_teams(user.teams.where(account_id: account.id).pluck(:id))
    end
  end

  def index?
    @account.users.include?(@user)
  end

  def update?
    @account_user.administrator?
  end

  def show?
    @account.users.include?(@user)
  end

  def edit?
    @account_user.administrator?
  end

  def create?
    @account_user.administrator?
  end

  def destroy?
    @account_user.administrator?
  end

  def logo?
    @account_user.administrator?
  end

  def send_instructions?
    @account_user.administrator?
  end

  def ssl_status?
    @account.users.include?(@user)
  end
end

PortalPolicy.prepend_mod_with('PortalPolicy')
