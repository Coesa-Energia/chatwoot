require 'rails_helper'

RSpec.describe Coesa::GuiaToken do
  let(:key) { Rails.application.key_generator.generate_key('coesa-guia-token-v1', 32) }

  def signed_token(claims)
    payload = Base64.urlsafe_encode64(claims.to_json, padding: false)
    signature = Base64.urlsafe_encode64(OpenSSL::HMAC.digest('SHA256', key, "v1.#{payload}"), padding: false)
    "v1.#{payload}.#{signature}"
  end

  def claims(overrides = {})
    now = Time.current.to_i
    { v: 1, account_id: 1, user_id: 7, conversation_id: 10_300, iat: now, exp: now + 300 }.merge(overrides)
  end

  def verify(token, account_id: 1, conversation_id: 10_300)
    described_class.verify(token, account_id: account_id, conversation_id: conversation_id)
  end

  describe '.issue' do
    it 'signs with HMAC-SHA256 derived from the application key and keeps the lifetime within five minutes' do
      travel_to Time.zone.at(1_800_000_000) do
        result = described_class.issue(account_id: 1, user_id: 7, conversation_id: 10_300)
        version, payload, signature = result[:token].split('.')
        decoded = JSON.parse(Base64.urlsafe_decode64(payload))

        expect(version).to eq('v1')
        expect(Base64.urlsafe_decode64(signature)).to eq(OpenSSL::HMAC.digest('SHA256', key, "v1.#{payload}"))
        expect(decoded).to eq(
          'v' => 1, 'account_id' => 1, 'user_id' => 7, 'conversation_id' => 10_300, 'iat' => 1_800_000_000, 'exp' => 1_800_000_300
        )
        expect(result[:expires_at]).to eq(1_800_000_300)
      end
    end

    it 'issues a token that verify accepts' do
      token = described_class.issue(account_id: 1, user_id: 7, conversation_id: 10_300)[:token]

      expect(verify(token)).to include('user_id' => 7, 'conversation_id' => 10_300)
    end
  end

  describe '.verify' do
    it 'accepts a valid token' do
      expect(verify(signed_token(claims))).to include('account_id' => 1, 'user_id' => 7, 'conversation_id' => 10_300)
    end

    it 'rejects a token for another conversation or another account' do
      token = signed_token(claims)

      expect(verify(token, conversation_id: 10_301)).to be_nil
      expect(verify(token, account_id: 2)).to be_nil
    end

    it 'rejects an expired token but accepts it inside the clock skew' do
      token = signed_token(claims(iat: Time.current.to_i - 400, exp: Time.current.to_i - 100))
      almost = signed_token(claims(iat: Time.current.to_i - 302, exp: Time.current.to_i - 2))

      expect(verify(token)).to be_nil
      expect(verify(almost)).not_to be_nil
    end

    it 'rejects a token issued in the future or with a lifetime above five minutes' do
      now = Time.current.to_i

      expect(verify(signed_token(claims(iat: now + 60, exp: now + 120)))).to be_nil
      expect(verify(signed_token(claims(exp: now + 301)))).to be_nil
      expect(verify(signed_token(claims(exp: now - 10, iat: now)))).to be_nil
    end

    it 'rejects tampered payload or signature' do
      token = signed_token(claims)
      version, payload, signature = token.split('.')
      other_payload = Base64.urlsafe_encode64(claims(user_id: 8).to_json, padding: false)

      expect(verify("#{version}.#{other_payload}.#{signature}")).to be_nil
      expect(verify("#{version}.#{payload}.#{signature[0..-3]}AA")).to be_nil
    end

    it 'rejects a token signed with another key' do
      payload = Base64.urlsafe_encode64(claims.to_json, padding: false)
      signature = Base64.urlsafe_encode64(OpenSSL::HMAC.digest('SHA256', 'outra-chave', "v1.#{payload}"), padding: false)

      expect(verify("v1.#{payload}.#{signature}")).to be_nil
    end

    it 'rejects wrong version and invalid claims even when correctly signed' do
      expect(verify(signed_token(claims(v: 2)))).to be_nil
      expect(verify(signed_token(claims(user_id: '7')))).to be_nil
      expect(verify(signed_token(claims(account_id: 0)))).to be_nil
      expect(verify(signed_token(claims.except(:user_id)))).to be_nil
    end

    it 'rejects malformed input' do
      ['', nil, 'lixo', 'v1.a.b', 'v1..', 'v2.a.b', 'a.b.c.d', 123, { a: 1 }].each do |input|
        expect(verify(input)).to be_nil
      end
    end

    it 'rejects a signed payload that is not a JSON object' do
      %w[[1,2] null 123 nao-json].each do |body|
        payload = Base64.urlsafe_encode64(body, padding: false)
        signature = Base64.urlsafe_encode64(OpenSSL::HMAC.digest('SHA256', key, "v1.#{payload}"), padding: false)

        expect(verify("v1.#{payload}.#{signature}")).to be_nil
      end
    end
  end
end
