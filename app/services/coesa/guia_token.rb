class Coesa::GuiaToken
  VERSION = 'v1'.freeze
  TTL_SECONDS = 300

  def self.issue(account_id:, user_id:, conversation_id:)
    new(account_id: account_id, user_id: user_id, conversation_id: conversation_id).issue
  end

  def initialize(account_id:, user_id:, conversation_id:)
    @account_id = account_id
    @user_id = user_id
    @conversation_id = conversation_id
  end

  def issue
    issued_at = Time.current.to_i
    payload = encode(payload_for(issued_at))
    { token: "#{VERSION}.#{payload}.#{signature(payload)}", expires_at: issued_at + TTL_SECONDS }
  end

  private

  def payload_for(issued_at)
    {
      v: 1,
      account_id: @account_id,
      user_id: @user_id,
      conversation_id: @conversation_id,
      iat: issued_at,
      exp: issued_at + TTL_SECONDS
    }
  end

  def encode(value)
    Base64.urlsafe_encode64(value.to_json, padding: false)
  end

  def signature(payload)
    Base64.urlsafe_encode64(OpenSSL::HMAC.digest('SHA256', secret, "#{VERSION}.#{payload}"), padding: false)
  end

  def secret
    value = ENV.fetch('COESA_GUIA_SECRET')
    raise ArgumentError, 'COESA_GUIA_SECRET is blank' if value.blank?

    value
  end
end
