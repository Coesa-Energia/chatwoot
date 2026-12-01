# Grupos de templates: só administradores configuram.
class TemplateGroupPolicy < ApplicationPolicy
  def index?
    @account_user.administrator?
  end

  def create?
    @account_user.administrator?
  end

  def update?
    @account_user.administrator?
  end

  def destroy?
    @account_user.administrator?
  end

  def enforcement?
    @account_user.administrator?
  end
end
