require 'rails_helper'

RSpec.describe Coesa::GuiaToken do
  let(:secret) { 'segredo-so-de-teste-nao-usar' }
  let(:published_vector) do
    'v1.eyJ2IjoxLCJhY2NvdW50X2lkIjoxLCJ1c2VyX2lkIjo3LCJjb252ZXJzYXRpb25faWQiOjEwMzAwLCJpYXQiOjE4MDAwMDAwMDAsImV4cCI6MTgwMDAwMDMwMH0.' \
      'Q-ML3wk7b4-prQgsrWmccto1vAhktDUfFaME-diebTQ'
  end

  describe '.issue' do
    it 'matches the token vector the AIOS verifies' do
      with_modified_env COESA_GUIA_SECRET: secret do
        travel_to Time.zone.at(1_800_000_000) do
          result = described_class.issue(account_id: 1, user_id: 7, conversation_id: 10_300)

          expect(result[:token]).to eq(published_vector)
          expect(result[:expires_at]).to eq(1_800_000_300)
        end
      end
    end

    it 'signs with HMAC-SHA256 and keeps the lifetime within five minutes' do
      with_modified_env COESA_GUIA_SECRET: secret do
        version, payload, signature = described_class.issue(account_id: 2, user_id: 3, conversation_id: 4)[:token].split('.')
        decoded = JSON.parse(Base64.urlsafe_decode64(payload))

        expect(version).to eq('v1')
        expect(Base64.urlsafe_decode64(signature)).to eq(OpenSSL::HMAC.digest('SHA256', secret, "v1.#{payload}"))
        expect(decoded.keys).to eq(%w[v account_id user_id conversation_id iat exp])
        expect(decoded['exp'] - decoded['iat']).to be <= 300
      end
    end

    it 'raises when the secret is missing or blank' do
      with_modified_env COESA_GUIA_SECRET: '' do
        expect { described_class.issue(account_id: 1, user_id: 1, conversation_id: 1) }.to raise_error(ArgumentError)
      end
      with_modified_env COESA_GUIA_SECRET: nil do
        expect { described_class.issue(account_id: 1, user_id: 1, conversation_id: 1) }.to raise_error(KeyError)
      end
    end
  end
end
