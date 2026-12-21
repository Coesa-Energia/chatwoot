require 'rails_helper'

RSpec.describe 'Coesa guia token API', type: :request do
  let(:account) { create(:account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:conversation) { create(:conversation, account: account) }
  let(:secret) { 'segredo-so-de-teste-nao-usar' }
  let(:path) { "/api/v1/accounts/#{account.id}/coesa/guia_token" }

  def decoded_payload(token)
    JSON.parse(Base64.urlsafe_decode64(token.split('.')[1]))
  end

  around do |example|
    with_modified_env(COESA_GUIA_SECRET: secret) { example.run }
  end

  describe 'GET /api/v1/accounts/{account.id}/coesa/guia_token' do
    it 'returns unauthorized without a session' do
      get path, params: { conversation_id: conversation.display_id }

      expect(response).to have_http_status(:unauthorized)
    end

    it 'returns forbidden for an agent without access to the conversation' do
      get path, params: { conversation_id: conversation.display_id }, headers: agent.create_new_auth_token, as: :json

      expect(response).to have_http_status(:forbidden)
      expect(response.body).not_to include('token')
    end

    it 'returns a short token bound to the agent and the conversation when the agent has access' do
      create(:inbox_member, user: agent, inbox: conversation.inbox)

      get path, params: { conversation_id: conversation.display_id }, headers: agent.create_new_auth_token, as: :json

      body = response.parsed_body
      payload = decoded_payload(body['token'])
      expect(response).to have_http_status(:success)
      expect(response.headers['Cache-Control']).to include('no-store')
      expect(payload).to include('v' => 1, 'account_id' => account.id, 'user_id' => agent.id, 'conversation_id' => conversation.display_id)
      expect(payload['exp'] - payload['iat']).to be <= 300
      expect(body['expires_at']).to eq(payload['exp'])
    end

    it 'returns a token to an administrator' do
      administrator = create(:user, account: account, role: :administrator)

      get path, params: { conversation_id: conversation.display_id }, headers: administrator.create_new_auth_token, as: :json

      expect(response).to have_http_status(:success)
      expect(decoded_payload(response.parsed_body['token'])['user_id']).to eq(administrator.id)
    end

    it 'does not find a conversation from another account' do
      other_conversation = create(:conversation)
      administrator = create(:user, account: account, role: :administrator)

      get path, params: { conversation_id: other_conversation.display_id }, headers: administrator.create_new_auth_token, as: :json

      expect(response).to have_http_status(:not_found)
    end

    it 'returns bad request without conversation_id' do
      administrator = create(:user, account: account, role: :administrator)

      get path, headers: administrator.create_new_auth_token, as: :json

      expect(response).to have_http_status(:bad_request)
    end
  end
end
