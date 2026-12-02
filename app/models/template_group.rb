# == Schema Information
#
# Table name: template_groups
#
#  id             :bigint           not null, primary key
#  description    :text
#  inbox_ids      :bigint           default([]), not null, is an Array
#  name           :string           not null
#  name_prefixes  :text             default([]), not null, is an Array
#  team_ids       :bigint           default([]), not null, is an Array
#  template_names :text             default([]), not null, is an Array
#  created_at     :datetime         not null
#  updated_at     :datetime         not null
#  account_id     :bigint           not null
#
# Indexes
#
#  index_template_groups_on_account_id  (account_id)
#

# Grupo de templates do WhatsApp: os templates (por nome exato ou prefixo do nome) que
# os times do grupo podem enviar nas caixas do grupo. Times vazios = todos os agentes;
# caixas vazias = todas as caixas. Só vale quando a conta liga template_groups_enforced.
class TemplateGroup < ApplicationRecord
  belongs_to :account

  validates :name, presence: true
  validate :teams_and_inboxes_belong_to_account

  before_validation :normalize_lists
  # O seletor lê os grupos no payload das caixas: renova o cache das caixas no navegador.
  after_commit -> { account.update_cache_key('inbox') }

  def includes_template?(template_name)
    name = template_name.to_s
    template_names.include?(name) || name_prefixes.any? { |prefix| name.start_with?(prefix) }
  end

  private

  def normalize_lists
    self.team_ids = clean_ids(team_ids)
    self.inbox_ids = clean_ids(inbox_ids)
    self.template_names = clean_texts(template_names)
    self.name_prefixes = clean_texts(name_prefixes).map(&:downcase).uniq
  end

  def clean_ids(values)
    Array(values).compact_blank.map(&:to_i).uniq
  end

  def clean_texts(values)
    Array(values).map { |value| value.to_s.strip }.compact_blank.uniq
  end

  def teams_and_inboxes_belong_to_account
    errors.add(:team_ids, 'must belong to the account') if (team_ids - account.teams.pluck(:id)).any?
    errors.add(:inbox_ids, 'must belong to the account') if (inbox_ids - account.inboxes.pluck(:id)).any?
  end
end
