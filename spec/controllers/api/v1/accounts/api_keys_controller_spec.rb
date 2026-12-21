require 'rails_helper'

RSpec.describe 'API keys', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, account: account, role: :administrator) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:inbox) { create(:inbox, account: account) }
  let(:conversation) { create(:conversation, account: account, inbox: inbox) }
  let(:base) { "/api/v1/accounts/#{account.id}" }

  def key_with(*scopes, user: admin, **attrs)
    create_key = account.api_keys.create!(user: user, name: 'Integração', scopes: scopes, **attrs)
    { api_access_token: create_key.token }
  end

  describe 'managing keys' do
    it 'lets an administrator create a key and shows the secret only once' do
      post "#{base}/api_keys", params: { api_key: { name: 'MCP', scopes: %w[conversations:read reports:read], expires_in_days: 30 } },
                               headers: admin.create_new_auth_token, as: :json

      expect(response).to have_http_status(:success)
      token = response.parsed_body['token']
      expect(token).to start_with('cwk_')
      key = account.api_keys.last
      expect(key.user).to eq(admin)
      expect(key.token_digest).to eq(ApiKey.digest(token))
      expect(key.expires_at).to be_within(1.minute).of(30.days.from_now)
    end

    it 'lists the keys without their secrets, with the permissions the screen offers' do
      key = account.api_keys.create!(user: admin, name: 'MCP', scopes: ['reports:read'])

      get "#{base}/api_keys", headers: admin.create_new_auth_token, as: :json

      listed = response.parsed_body['payload'].first
      expect(listed['token_hint']).to eq(key.token_hint)
      expect(listed['user']['name']).to eq(admin.name)
      expect(response.body).not_to include(key.token)
      expect(response.body).not_to include(key.token_digest)
      expect(response.parsed_body['permissions']).to include('messages' => ['send'])
    end

    it 'rejects unknown permissions and keys without any' do
      post "#{base}/api_keys", params: { api_key: { name: 'X', scopes: ['everything:please'] } }, headers: admin.create_new_auth_token, as: :json
      expect(response).to have_http_status(:unprocessable_entity)

      post "#{base}/api_keys", params: { api_key: { name: 'X', scopes: [] } }, headers: admin.create_new_auth_token, as: :json
      expect(response).to have_http_status(:unprocessable_entity)
      expect(account.api_keys.count).to eq(0)
    end

    it 'blocks agents' do
      post "#{base}/api_keys", params: { api_key: { name: 'X', scopes: ['*'] } }, headers: agent.create_new_auth_token, as: :json

      expect(response).to have_http_status(:unauthorized)
    end

    it 'never lets a key create, list or delete keys, even with full access' do
      headers = key_with('*')

      post "#{base}/api_keys", params: { api_key: { name: 'Outra', scopes: ['*'] } }, headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
      get "#{base}/api_keys", headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
      delete "#{base}/api_keys/#{account.api_keys.last.id}", headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
      expect(account.api_keys.count).to eq(1)
    end

    it 'stops working when deleted, expired or when its user leaves the account' do
      headers = key_with('conversations:read')
      get "#{base}/conversations", headers: headers, as: :json
      expect(response).to have_http_status(:success)
      expect(account.api_keys.last.last_used_at).to be_present

      short_lived = key_with('conversations:read', expires_at: 1.day.from_now)
      travel_to(2.days.from_now) do
        get "#{base}/conversations", headers: short_lived, as: :json
        expect(response).to have_http_status(:unauthorized)
      end

      delete "#{base}/api_keys/#{account.api_keys.first.id}", headers: admin.create_new_auth_token, as: :json
      get "#{base}/conversations", headers: headers, as: :json
      expect(response).to have_http_status(:unauthorized)

      agent_headers = key_with('conversations:read', user: agent)
      agent.account_users.find_by(account: account).destroy!
      get "#{base}/conversations", headers: agent_headers, as: :json
      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe 'what a key reaches' do
    it 'reads with a read permission and is refused what it was not given' do
      headers = key_with('conversations:read')

      get "#{base}/conversations/#{conversation.display_id}", headers: headers, as: :json
      expect(response).to have_http_status(:success)
      post "#{base}/conversations/filter", params: { payload: [] }, headers: headers, as: :json
      expect(response).not_to have_http_status(:forbidden)

      post "#{base}/conversations/#{conversation.display_id}/labels", params: { labels: ['x'] }, headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
      expect(response.parsed_body['missing_permissions']).to eq(['conversations:write'])

      get "#{base}/contacts", headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
      get "/api/v2/accounts/#{account.id}/reports/summary", params: { type: 'account' }, headers: headers, as: :json
      expect(response.parsed_body['missing_permissions']).to eq(['reports:read'])
    end

    it 'writes internal notes with conversations:write but needs messages:send to reach the customer' do
      headers = key_with('conversations:write')
      messages = "#{base}/conversations/#{conversation.display_id}/messages"

      post messages, params: { content: 'nota', private: true }, headers: headers, as: :json
      expect(response).to have_http_status(:success)

      post messages, params: { content: 'oi' }, headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
      expect(response.parsed_body['missing_permissions']).to eq(['messages:send'])
      expect(conversation.messages.where(private: false, message_type: :outgoing).count).to eq(0)

      post messages, params: { content: 'oi' }, headers: key_with('messages:send'), as: :json
      expect(response).to have_http_status(:success)
    end

    it 'needs messages:send for every route that reaches the customer or takes the conversation out' do
      conversation_path = "#{base}/conversations/#{conversation.display_id}"
      macro = create(:macro, account: account, created_by: admin)
      write_only = key_with('conversations:write', 'contacts:read')

      post "#{conversation_path}/transcript", params: { email: 'fora@exemplo.test' }, headers: write_only, as: :json
      expect(response.parsed_body['missing_permissions']).to eq(['messages:send'])
      post "#{conversation_path}/contact_info_request", headers: write_only, as: :json
      expect(response.parsed_body['missing_permissions']).to eq(['messages:send'])
      post "#{base}/macros/#{macro.id}/execute", params: { conversation_ids: [conversation.display_id] }, headers: write_only, as: :json
      expect(response.parsed_body['missing_permissions']).to eq(['messages:send'])

      post "#{conversation_path}/transcript", params: { email: 'fora@exemplo.test' }, headers: key_with('messages:send'), as: :json
      expect(response.parsed_body['missing_permissions']).to eq(['conversations:read'])
      sender = key_with('conversations:write', 'messages:send')
      post "#{base}/macros/#{macro.id}/execute", params: { conversation_ids: [conversation.display_id] }, headers: sender, as: :json
      expect(response).to have_http_status(:success)
    end

    it 'needs contacts:write for bulk actions on contacts' do
      contact = create(:contact, account: account)
      params = { type: 'Contact', ids: [contact.id], action_name: 'delete' }

      post "#{base}/bulk_actions", params: params, headers: key_with('conversations:write'), as: :json
      expect(response.parsed_body['missing_permissions']).to eq(['contacts:write'])
      expect(account.contacts.exists?(contact.id)).to be(true)

      post "#{base}/bulk_actions", params: { type: 'Conversation', ids: [conversation.display_id], fields: { status: 'resolved' } },
                                   headers: key_with('conversations:write'), as: :json
      expect(response).to have_http_status(:success)
    end

    it 'needs every read permission for the combined search, which returns contacts and articles too' do
      get "#{base}/search", params: { q: 'ana' }, headers: key_with('conversations:read'), as: :json
      expect(response.parsed_body['missing_permissions']).to eq(%w[contacts:read knowledge_base:read])

      get "#{base}/search/conversations", params: { q: 'ana' }, headers: key_with('conversations:read'), as: :json
      expect(response).to have_http_status(:success)
      get "#{base}/search", params: { q: 'ana' }, headers: key_with('conversations:read', 'contacts:read', 'knowledge_base:read'), as: :json
      expect(response).to have_http_status(:success)
    end

    it 'keeps inbox credentials behind settings while workspace reads names' do
      headers = key_with('conversations:read', 'workspace:read')

      get "#{base}/agents", headers: headers, as: :json
      expect(response).to have_http_status(:success)
      get "#{base}/inboxes", headers: headers, as: :json
      expect(response.parsed_body['missing_permissions']).to eq(['settings:read'])
      post "#{base}/labels", params: { title: 'nova' }, headers: headers, as: :json
      expect(response.parsed_body['missing_permissions']).to eq(['settings:write'])

      get "#{base}/inboxes", headers: key_with('settings:read'), as: :json
      expect(response).to have_http_status(:success)
    end

    it 'stays inside its own account and out of the profile' do
      other = create(:account)
      create(:account_user, account: other, user: admin, role: :administrator)
      headers = key_with('*')

      get "/api/v1/accounts/#{other.id}/conversations", headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
      get "/api/v1/accounts/#{other.id}", headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)

      get '/api/v1/profile', headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
      expect(response.body).not_to include(admin.access_token.token, admin.pubsub_token)
      put '/api/v1/profile', params: { profile: { name: 'Outro' } }, headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
      post "#{base}/agents/#{agent.id}/impersonation_link", headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
    end

    it 'never reaches more than its user does' do
      get "#{base}/api_keys/current", headers: key_with('*', user: agent), as: :json
      expect(response.parsed_body['user']['role']).to eq('agent')

      post "#{base}/labels", params: { title: 'nova' }, headers: key_with('*', user: agent), as: :json
      expect(response).to have_http_status(:unauthorized)
    end

    it 'leaves the profile token working as before' do
      get "#{base}/conversations", headers: { api_access_token: admin.access_token.token }, as: :json

      expect(response).to have_http_status(:success)
    end
  end

  describe 'self description' do
    it 'tells a key what it can do and names the inboxes without their credentials' do
      create(:inbox_member, user: admin, inbox: inbox)
      get "#{base}/api_keys/current", headers: key_with('conversations:read'), as: :json

      body = response.parsed_body
      expect(body['scopes']).to eq(['conversations:read'])
      expect(body['inboxes']).to eq([{ 'id' => inbox.id, 'name' => inbox.name, 'channel_type' => inbox.channel_type, 'phone_number' => nil }])

      get "#{base}/api_keys/current", headers: { api_access_token: admin.access_token.token }, as: :json
      expect(response.parsed_body['scopes']).to eq(['*'])
    end

    it 'shows messages:send on the routes that reach the customer' do
      get "#{base}/api_keys/catalog", headers: key_with('reports:read'), as: :json

      prefix = '/api/v1/accounts/:account_id'
      by_path = response.parsed_body['payload'].to_h { |r| ["#{r['method']} #{r['path'].delete_prefix(prefix)}", r['permissions']] }
      expect(by_path['POST /conversations/:id/transcript']).to eq(%w[conversations:read messages:send])
      expect(by_path['POST /conversations/:conversation_id/contact_info_request']).to eq(['messages:send'])
      expect(by_path['POST /macros/:id/execute']).to eq(%w[conversations:write messages:send])
    end

    it 'lists every account route with the permission it needs' do
      get "#{base}/api_keys/catalog", headers: key_with('reports:read'), as: :json

      routes = response.parsed_body['payload']
      find = ->(method, path) { routes.find { |r| r['method'] == method && r['path'] == "/api/v1/accounts/:account_id#{path}" } }
      expect(find.call('GET', '/conversations')['permissions']).to eq(['conversations:read'])
      expect(find.call('POST', '/conversations/:conversation_id/messages')['permissions']).to eq(['messages:send'])
      expect(find.call('GET', '/inboxes/:id/message_templates')['permissions']).to eq(['workspace:read'])
      expect(find.call('DELETE', '/webhooks/:id')['permissions']).to eq(['settings:write'])
      expect(find.call('POST', '/api_keys')).to be_nil
      expect(find.call('POST', '/agents/:id/impersonation_link')).to be_nil
    end
  end
end
