require 'rails_helper'

RSpec.describe 'Coesa guia token API', type: :request do
  let(:account) { create(:account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:administrator) { create(:user, account: account, role: :administrator) }
  let(:conversation) { create(:conversation, account: account) }
  let(:path) { "/api/v1/accounts/#{account.id}/coesa/guia_token" }
  let(:verify_path) { "#{path}/verificar" }

  def decoded_payload(token)
    JSON.parse(Base64.urlsafe_decode64(token.split('.')[1]))
  end

  def issue_token(user: agent, conversation_id: conversation.display_id, account_id: account.id)
    Coesa::GuiaToken.issue(account_id: account_id, user_id: user.id, conversation_id: conversation_id)[:token]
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
      get path, params: { conversation_id: conversation.display_id }, headers: administrator.create_new_auth_token, as: :json

      expect(response).to have_http_status(:success)
      expect(decoded_payload(response.parsed_body['token'])['user_id']).to eq(administrator.id)
    end

    it 'does not find a conversation from another account' do
      other_conversation = create(:conversation)

      get path, params: { conversation_id: other_conversation.display_id }, headers: administrator.create_new_auth_token, as: :json

      expect(response).to have_http_status(:not_found)
    end

    it 'returns unprocessable entity without conversation_id' do
      get path, headers: administrator.create_new_auth_token, as: :json

      expect(response).to have_http_status(:unprocessable_entity)
    end
  end

  describe 'with an API key' do
    it 'never reaches the token routes, whatever the permissions of the key' do
      %w[settings:read settings:write conversations:read *].each do |scope|
        key = account.api_keys.create!(user: administrator, name: 'Integração', scopes: [scope])
        headers = { api_access_token: key.token }

        get path, params: { conversation_id: conversation.display_id }, headers: headers, as: :json
        expect(response).to have_http_status(:forbidden)
      end
    end

    it 'keeps both routes out of the API key permission catalog' do
      %w[show verificar].each do |action|
        required = ApiKeys::Permissions.required(controller: 'api/v1/accounts/coesa_guia_tokens', action: action, read: action == 'show')

        expect(required).to be_nil
      end
    end
  end

  describe 'POST /api/v1/accounts/{account.id}/coesa/guia_token/verificar' do
    it 'returns unauthorized without a session' do
      post verify_path, params: { token: issue_token, conversation_id: conversation.display_id }, as: :json

      expect(response).to have_http_status(:unauthorized)
    end

    it 'returns forbidden for a non administrator' do
      post verify_path, params: { token: issue_token, conversation_id: conversation.display_id }, headers: agent.create_new_auth_token, as: :json

      expect(response).to have_http_status(:forbidden)
    end

    it 'confirms a valid token to an administrator and returns only the identity claims' do
      headers = administrator.create_new_auth_token
      post verify_path, params: { token: issue_token, conversation_id: conversation.display_id }, headers: headers, as: :json

      expect(response).to have_http_status(:success)
      expect(response.parsed_body.keys).to match_array(%w[ok user_id conversation_id exp])
      expect(response.parsed_body).to include('ok' => true, 'user_id' => agent.id, 'conversation_id' => conversation.display_id)
    end

    it 'returns unauthorized for a tampered token, another conversation or another account' do
      headers = administrator.create_new_auth_token
      tampered = "#{issue_token[0..-3]}AA"

      [
        { token: tampered, conversation_id: conversation.display_id },
        { token: issue_token, conversation_id: conversation.display_id + 1 },
        { token: issue_token(account_id: account.id + 1), conversation_id: conversation.display_id },
        { token: 'lixo', conversation_id: conversation.display_id },
        { conversation_id: conversation.display_id }
      ].each do |params|
        post verify_path, params: params, headers: headers, as: :json

        expect(response).to have_http_status(:unauthorized)
        expect(response.parsed_body).to eq('ok' => false)
      end
    end

    it 'returns unauthorized for an expired token' do
      token = issue_token
      travel_to 10.minutes.from_now do
        headers = administrator.create_new_auth_token
        post verify_path, params: { token: token, conversation_id: conversation.display_id }, headers: headers, as: :json

        expect(response).to have_http_status(:unauthorized)
      end
    end
  end
end
