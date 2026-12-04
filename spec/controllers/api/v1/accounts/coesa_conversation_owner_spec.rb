require 'rails_helper'

# Coesa: responsável não tira a conversa de si; caixa pode proibir templates; payload diz se o agente vê tudo.
RSpec.describe 'Coesa conversation owner rules', type: :request do
  let(:account) { create(:account) }
  let(:inbox) { create(:inbox, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:colleague) { create(:user, account: account, role: :agent) }
  let(:admin) { create(:user, account: account, role: :administrator) }
  let(:conversation) { create(:conversation, account: account, inbox: inbox, assignee: agent) }

  before do
    create(:inbox_member, inbox: inbox, user: agent)
    create(:inbox_member, inbox: inbox, user: colleague)
  end

  def assign(user, assignee_id, headers: user.create_new_auth_token)
    post "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}/assignments",
         params: { assignee_id: assignee_id }, headers: headers, as: :json
  end

  describe 'assignment lock' do
    it 'blocks the assignee from unassigning or handing off an open conversation' do
      [nil, colleague.id].each do |target|
        assign(agent, target)
        expect(response).to have_http_status(:unauthorized)
      end
      expect(conversation.reload.assignee_id).to eq(agent.id)
    end

    it 'lets administrators and conversation_reassign profiles transfer' do
      assign(admin, colleague.id)
      expect(response).to have_http_status(:success)
      expect(conversation.reload.assignee_id).to eq(colleague.id)

      role = create(:custom_role, account: account, permissions: %w[conversation_manage conversation_reassign])
      supervisor = create(:user)
      create(:account_user, account: account, user: supervisor, role: :agent, custom_role: role)
      create(:inbox_member, inbox: inbox, user: supervisor)
      conversation.update!(assignee: supervisor)
      assign(supervisor, agent.id)
      expect(response).to have_http_status(:success)
    end

    it 'lets conversation_transfer hand the conversation to someone else, but not leave it unassigned' do
      role = create(:custom_role, account: account, permissions: %w[conversation_manage conversation_transfer])
      account.account_users.find_by(user: agent).update!(custom_role: role)

      assign(agent, nil)
      expect(response).to have_http_status(:unauthorized)

      assign(agent, colleague.id)
      expect(response).to have_http_status(:success)
      expect(conversation.reload.assignee_id).to eq(colleague.id)
    end

    context 'when the agent only sees their own conversations in the inbox' do
      let(:role) { create(:custom_role, account: account, permissions: %w[conversation_manage conversation_transfer]) }

      before do
        account.account_users.find_by(user: agent).update!(custom_role: role)
        InboxMember.find_by(inbox: inbox, user: agent).update!(see_all_conversations: false)
        conversation.conversation_participants.find_or_create_by!(user_id: agent.id)
      end

      it 'drops their participation when they hand the conversation off, so they lose access' do
        assign(agent, colleague.id)

        expect(response).to have_http_status(:success)
        expect(conversation.reload.conversation_participants.pluck(:user_id)).not_to include(agent.id)
      end

      it 'does not let them take the conversation back once it belongs to someone else' do
        conversation.update!(assignee: colleague)
        assign(agent, agent.id)

        expect(response).to have_http_status(:unauthorized)
        expect(conversation.reload.assignee_id).to eq(colleague.id)
      end
    end

    it 'still lets agents who see the whole inbox take conversations of others (e.g. sellers taking over Sofia)' do
      conversation.update!(assignee: colleague)
      assign(agent, agent.id)

      expect(response).to have_http_status(:success)
    end

    it 'keeps integrations using an API token free (e.g. Sofia handing a lead to a seller)' do
      assign(agent, colleague.id, headers: { api_access_token: agent.access_token.token })

      expect(response).to have_http_status(:success)
      expect(conversation.reload.assignee_id).to eq(colleague.id)
    end

    it 'allows changes after the conversation is resolved' do
      conversation.resolved!
      assign(agent, nil)

      expect(response).to have_http_status(:success)
    end

    it 'blocks bulk unassignment of own open conversations' do
      post "/api/v1/accounts/#{account.id}/bulk_actions",
           params: { type: 'Conversation', ids: [conversation.display_id], fields: { assignee_id: nil } },
           headers: agent.create_new_auth_token, as: :json

      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe 'templates per inbox' do
    it 'blocks templates when the inbox disables them, even for administrators' do
      inbox.update!(templates_enabled: false)
      create(:inbox_member, inbox: inbox, user: admin)

      post "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}/messages",
           params: { content: 'oi', template_params: { name: 'cobranca_x', language: 'pt_BR', processed_params: {} } },
           headers: admin.create_new_auth_token, as: :json

      expect(response).to have_http_status(:unauthorized)
    end

    it 'lets administrators turn templates off for an inbox' do
      patch "/api/v1/accounts/#{account.id}/inboxes/#{inbox.id}",
            params: { templates_enabled: false }, headers: admin.create_new_auth_token, as: :json

      expect(inbox.reload.templates_enabled).to be(false)
    end
  end

  describe 'inbox payload' do
    it 'tells whether the current agent sees every conversation of the inbox' do
      InboxMember.find_by(inbox: inbox, user: agent).update!(see_all_conversations: false)

      get "/api/v1/accounts/#{account.id}/inboxes", headers: agent.create_new_auth_token, as: :json

      payload = response.parsed_body['payload'].find { |i| i['id'] == inbox.id }
      expect(payload['see_all_conversations']).to be(false)
      expect(payload['templates_enabled']).to be(true)
    end
  end
end
