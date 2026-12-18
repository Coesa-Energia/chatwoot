# label_manage: gerencia etiquetas dos próprios times (o controller limita ao time).
# label_manage_all: gerencia todas as etiquetas, globais e de qualquer time.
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
    permissions = @account_user.custom_role&.permissions || []
    permissions.intersect?(%w[label_manage label_manage_all])
  end
end
