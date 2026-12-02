class UserPolicy < ApplicationPolicy
  def index?
    true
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

  def bulk_create?
    @account_user.administrator?
  end

  # O controller ainda exige que o usuário seja Super Admin.
  def impersonation_link?
    @account_user.administrator?
  end
end
