# == Schema Information
#
# Table name: api_keys
#
#  id           :bigint           not null, primary key
#  expires_at   :datetime
#  last_used_at :datetime
#  name         :string           not null
#  scopes       :text             default([]), not null, is an Array
#  token_digest :string           not null
#  token_hint   :string           not null
#  created_at   :datetime         not null
#  updated_at   :datetime         not null
#  account_id   :bigint           not null
#  user_id      :bigint           not null
#
# Indexes
#
#  index_api_keys_on_account_id    (account_id)
#  index_api_keys_on_token_digest  (token_digest) UNIQUE
#  index_api_keys_on_user_id       (user_id)
#

# Chave de API da conta: age como o usuário que a criou (as permissões dele continuam valendo) e só alcança
# o que as permissões da chave liberam. Diferente do token do perfil, pode haver várias, com nome e validade,
# e apagar uma não derruba as outras integrações.
class ApiKey < ApplicationRecord
  TOKEN_PREFIX = 'cwk_'.freeze
  LAST_USED_PRECISION = 10.minutes

  belongs_to :account
  belongs_to :user

  # O segredo completo só existe em memória, logo depois de criar.
  attr_reader :token

  before_validation :normalize_scopes
  before_validation :generate_token, on: :create

  validates :name, presence: true, length: { maximum: 80 }
  validates :scopes, presence: true
  validate :scopes_are_known
  validate :expiry_in_the_future, on: :create

  def self.authenticate(token)
    return unless token.to_s.start_with?(TOKEN_PREFIX)

    key = find_by(token_digest: digest(token))
    key unless key.nil? || key.expired?
  end

  def self.digest(token)
    Digest::SHA256.hexdigest(token.to_s)
  end

  def expired?
    expires_at.present? && expires_at <= Time.current
  end

  def allows?(scope)
    ApiKeys::Permissions.granted?(scopes, scope)
  end

  # Uma gravação a cada 10 minutos por chave basta para mostrar "usada por último" sem pesar em cada requisição.
  def touch_last_used
    return if last_used_at.present? && last_used_at > LAST_USED_PRECISION.ago

    update_column(:last_used_at, Time.current) # rubocop:disable Rails/SkipsModelValidations
  end

  private

  def normalize_scopes
    self.scopes = Array(scopes).map(&:to_s).compact_blank.uniq
  end

  def generate_token
    @token = "#{TOKEN_PREFIX}#{SecureRandom.alphanumeric(40)}"
    self.token_digest = self.class.digest(@token)
    self.token_hint = "#{@token.first(8)}…#{@token.last(4)}"
  end

  def scopes_are_known
    unknown = scopes - ApiKeys::Permissions::SCOPES
    errors.add(:scopes, "unknown: #{unknown.join(', ')}") if unknown.any?
  end

  def expiry_in_the_future
    errors.add(:expires_at, 'must be in the future') if expires_at.present? && expires_at <= Time.current
  end
end
