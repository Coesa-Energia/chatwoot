class Coesa::GuiaToken
  VERSION = 'v1'.freeze
  KEY_SALT = 'coesa-guia-token-v1'.freeze
  TTL_SECONDS = 300
  CLOCK_SKEW_SECONDS = 5
  INTEGER_CLAIMS = %w[account_id user_id conversation_id iat exp].freeze

  def self.issue(account_id:, user_id:, conversation_id:)
    issued_at = Time.current.to_i
    payload = encode(
      v: 1, account_id: account_id, user_id: user_id, conversation_id: conversation_id, iat: issued_at, exp: issued_at + TTL_SECONDS
    )
    { token: "#{VERSION}.#{payload}.#{sign(payload)}", expires_at: issued_at + TTL_SECONDS }
  end

  def self.verify(token, account_id:, conversation_id:)
    parts = token.to_s.split('.', -1)
    return unless parts.length == 3 && parts.first == VERSION && ActiveSupport::SecurityUtils.secure_compare(parts.last, sign(parts[1]))

    claims = decode(parts[1])
    claims if claims && valid_claims?(claims, account_id, conversation_id)
  end

  def self.encode(claims)
    Base64.urlsafe_encode64(claims.to_json, padding: false)
  end

  def self.decode(payload)
    claims = JSON.parse(Base64.urlsafe_decode64(payload))
    claims if claims.is_a?(Hash)
  rescue JSON::ParserError, ArgumentError
    nil
  end

  def self.sign(payload)
    key = Rails.application.key_generator.generate_key(KEY_SALT, 32)
    Base64.urlsafe_encode64(OpenSSL::HMAC.digest('SHA256', key, "#{VERSION}.#{payload}"), padding: false)
  end

  def self.valid_claims?(claims, account_id, conversation_id)
    return false unless claims['v'] == 1 && INTEGER_CLAIMS.all? { |name| claims[name].is_a?(Integer) && claims[name].positive? }

    within_lifetime?(claims) && claims['account_id'] == account_id && claims['conversation_id'] == conversation_id
  end

  def self.within_lifetime?(claims)
    now = Time.current.to_i
    lifetime = claims['exp'] - claims['iat']
    lifetime.positive? && lifetime <= TTL_SECONDS && now <= claims['exp'] + CLOCK_SKEW_SECONDS && claims['iat'] <= now + CLOCK_SKEW_SECONDS
  end

  private_class_method :encode, :decode, :sign, :valid_claims?, :within_lifetime?
end
