# Quais templates do WhatsApp um usuário pode usar numa caixa, segundo os grupos de templates.
# Sem restrição: controle desligado na conta, administrador, ou chamada sem usuário da conta
# (bots, integrações por token de plataforma).
class TemplateGroups::Access
  def initialize(account:, account_user:, inbox:)
    @account = account
    @account_user = account_user
    @inbox = inbox
  end

  def restricted?
    ActiveModel::Type::Boolean.new.cast(@account.template_groups_enforced) == true &&
      @account_user.present? && !@account_user.administrator?
  end

  # Grupos desta caixa; com restrição, só os dos times do usuário (o seletor organiza os templates por eles).
  def groups
    @groups ||= @account.template_groups.order(:name).select { |group| in_inbox?(group) && for_user?(group) }
  end

  def allowed?(template_name)
    !restricted? || groups.any? { |group| group.includes_template?(template_name) }
  end

  private

  def in_inbox?(group)
    group.inbox_ids.empty? || group.inbox_ids.include?(@inbox&.id)
  end

  def for_user?(group)
    !restricted? || group.team_ids.empty? || group.team_ids.intersect?(team_ids)
  end

  def team_ids
    @team_ids ||= @account_user.user.teams.where(account_id: @account.id).pluck(:id)
  end
end
