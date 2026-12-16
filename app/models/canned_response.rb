# == Schema Information
#
# Table name: canned_responses
#
#  id         :integer          not null, primary key
#  content    :text
#  short_code :string
#  created_at :datetime         not null
#  updated_at :datetime         not null
#  account_id :integer          not null
#  team_id    :bigint
#
# Indexes
#
#  index_canned_responses_on_team_id  (team_id)
#

class CannedResponse < ApplicationRecord
  include AccountCacheRevalidator

  validates :content, presence: true
  validates :short_code, presence: true
  validates :account, presence: true
  validates :short_code, uniqueness: { scope: [:account_id, :team_id] }
  validate :team_belongs_to_account

  belongs_to :account
  # Sem time = resposta visível para todos.
  belongs_to :team, optional: true

  scope :visible_to_teams, ->(team_ids) { where(team_id: [nil, *team_ids]) }

  scope :order_by_search, lambda { |search|
    short_code_starts_with = sanitize_sql_array(['WHEN short_code ILIKE ? THEN 1', "#{search}%"])
    short_code_like = sanitize_sql_array(['WHEN short_code ILIKE ? THEN 0.5', "%#{search}%"])
    content_like = sanitize_sql_array(['WHEN content ILIKE ? THEN 0.2', "%#{search}%"])

    order_clause = "CASE #{short_code_starts_with} #{short_code_like} #{content_like} ELSE 0 END"

    order(Arel.sql(order_clause) => :desc)
  }

  private

  def team_belongs_to_account
    return if team_id.blank? || team&.account_id == account_id

    errors.add(:team_id, 'must belong to the same account')
  end
end
