# label_manage: gerencia etiquetas dos próprios times (o controller limita ao time).
module Enterprise::LabelPolicy
  def show?
    label_manager? || super
  end

  def create?
    label_manager? || super
  end

  def update?
    label_manager? || super
  end

  def destroy?
    label_manager? || super
  end

  private

  def label_manager?
    @account_user.custom_role&.permissions&.include?('label_manage') || false
  end
end
