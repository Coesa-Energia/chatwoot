require 'rails_helper'

# Permissões Coesa do papel personalizado: etiquetas por time, respostas prontas,
# mesclar/excluir contatos e envio de templates.
RSpec.describe 'Coesa custom role permissions', type: :request do
  let(:account) { create(:account) }
  let(:team_a) { create(:team, account: account) }
  let(:team_b) { create(:team, account: account) }
  let(:admin) { create(:user, account: account, role: :administrator) }

  def user_with_role(permissions, team: nil)
    role = create(:custom_role, account: account, permissions: permissions)
    user = create(:user)
    create(:account_user, account: account, user: user, role: :agent, custom_role: role)
    create(:team_member, team: team, user: user) if team
    user
  end

  describe 'labels per team' do
    let!(:global_label) { create(:label, account: account, title: 'global') }
    let!(:label_a) { create(:label, account: account, title: 'do-time-a', team: team_a) }
    let!(:label_b) { create(:label, account: account, title: 'do-time-b', team: team_b) }
    let(:manager) { user_with_role(%w[conversation_manage label_manage], team: team_a) }

    it 'lists global labels and the labels of the own teams only' do
      get "/api/v1/accounts/#{account.id}/labels", headers: manager.create_new_auth_token, as: :json

      titles = response.parsed_body['payload'].pluck('title')
      expect(titles).to contain_exactly('global', 'do-time-a')
    end

    it 'lists every label for administrators' do
      get "/api/v1/accounts/#{account.id}/labels", headers: admin.create_new_auth_token, as: :json

      expect(response.parsed_body['payload'].pluck('team_id')).to contain_exactly(nil, team_a.id, team_b.id)
    end

    it 'lets a label manager create a label for the own team' do
      post "/api/v1/accounts/#{account.id}/labels",
           params: { label: { title: 'nova', team_id: team_a.id } },
           headers: manager.create_new_auth_token, as: :json

      expect(response).to have_http_status(:success)
      expect(Label.find_by(title: 'nova').team_id).to eq(team_a.id)
    end

    it 'blocks a label manager from creating global labels or labels of other teams' do
      [nil, team_b.id].each do |team_id|
        post "/api/v1/accounts/#{account.id}/labels",
             params: { label: { title: "nova-#{team_id}", team_id: team_id } },
             headers: manager.create_new_auth_token, as: :json

        expect(response).to have_http_status(:unauthorized)
      end
      expect(Label.where('title LIKE ?', 'nova%')).to be_empty
    end

    it 'lets a label manager edit and delete only the labels of the own teams' do
      patch "/api/v1/accounts/#{account.id}/labels/#{label_a.id}",
            params: { label: { description: 'ok' } }, headers: manager.create_new_auth_token, as: :json
      expect(response).to have_http_status(:success)

      [global_label, label_b].each do |label|
        delete "/api/v1/accounts/#{account.id}/labels/#{label.id}", headers: manager.create_new_auth_token, as: :json
        expect(response).to have_http_status(:unauthorized)
      end
      expect(Label.where(id: [global_label.id, label_b.id]).count).to eq(2)
    end

    it 'blocks moving a label to another team' do
      patch "/api/v1/accounts/#{account.id}/labels/#{label_a.id}",
            params: { label: { team_id: team_b.id } }, headers: manager.create_new_auth_token, as: :json

      expect(response).to have_http_status(:unauthorized)
      expect(label_a.reload.team_id).to eq(team_a.id)
    end

    it 'blocks custom roles without label_manage' do
      agent = user_with_role(%w[conversation_manage], team: team_a)
      post "/api/v1/accounts/#{account.id}/labels",
           params: { label: { title: 'nova', team_id: team_a.id } },
           headers: agent.create_new_auth_token, as: :json

      expect(response).to have_http_status(:unauthorized)
    end

    context 'with label_manage_all' do
      let(:all_manager) { user_with_role(%w[conversation_manage label_manage_all], team: team_a) }

      it 'lists every label' do
        get "/api/v1/accounts/#{account.id}/labels", headers: all_manager.create_new_auth_token, as: :json

        expect(response.parsed_body['payload'].pluck('title')).to contain_exactly('global', 'do-time-a', 'do-time-b')
      end

      it 'creates global labels and labels of other teams' do
        [nil, team_b.id].each do |team_id|
          post "/api/v1/accounts/#{account.id}/labels",
               params: { label: { title: "nova-#{team_id || 'global'}", team_id: team_id } },
               headers: all_manager.create_new_auth_token, as: :json

          expect(response).to have_http_status(:success)
        end
        expect(Label.find_by(title: 'nova-global').team_id).to be_nil
        expect(Label.find_by(title: "nova-#{team_b.id}").team_id).to eq(team_b.id)
      end

      it 'edits, moves and deletes labels of any team' do
        patch "/api/v1/accounts/#{account.id}/labels/#{label_b.id}",
              params: { label: { team_id: nil } }, headers: all_manager.create_new_auth_token, as: :json
        expect(label_b.reload.team_id).to be_nil

        delete "/api/v1/accounts/#{account.id}/labels/#{global_label.id}", headers: all_manager.create_new_auth_token, as: :json
        expect(response).to have_http_status(:success)
        expect(Label.exists?(global_label.id)).to be(false)
      end
    end

    it 'turns team labels into global labels when the team is deleted' do
      team_a.destroy!

      expect(label_a.reload.team_id).to be_nil
    end

    it 'rejects a team from another account' do
      other_team = create(:team)
      label = build(:label, account: account, title: 'outra', team: other_team)

      expect(label).not_to be_valid
    end
  end

  describe 'canned_response_manage' do
    let!(:canned_response) { create(:canned_response, account: account) }

    it 'lets the role edit canned responses' do
      user = user_with_role(%w[conversation_manage canned_response_manage])
      patch "/api/v1/accounts/#{account.id}/canned_responses/#{canned_response.id}",
            params: { canned_response: { short_code: 'novo' } }, headers: user.create_new_auth_token, as: :json

      expect(response).to have_http_status(:success)
      expect(canned_response.reload.short_code).to eq('novo')
    end

    it 'does not reach responses of other teams nor change the team' do
      user = user_with_role(%w[conversation_manage canned_response_manage])
      team = create(:team, account: account)
      other = create(:canned_response, account: account, team: team)
      headers = user.create_new_auth_token

      patch "/api/v1/accounts/#{account.id}/canned_responses/#{other.id}",
            params: { canned_response: { short_code: 'novo' } }, headers: headers, as: :json
      expect(response).to have_http_status(:not_found)

      patch "/api/v1/accounts/#{account.id}/canned_responses/#{canned_response.id}",
            params: { canned_response: { team_id: team.id } }, headers: headers, as: :json
      expect(canned_response.reload.team_id).to be_nil
    end

    it 'keeps blocking roles without it' do
      user = user_with_role(%w[conversation_manage])
      delete "/api/v1/accounts/#{account.id}/canned_responses/#{canned_response.id}",
             headers: user.create_new_auth_token, as: :json

      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe 'contact_merge_delete' do
    let!(:base_contact) { create(:contact, account: account) }
    let!(:mergee_contact) { create(:contact, account: account) }

    it 'lets the role merge and delete contacts' do
      user = user_with_role(%w[contact_manage contact_merge_delete])
      post "/api/v1/accounts/#{account.id}/actions/contact_merge",
           params: { base_contact_id: base_contact.id, mergee_contact_id: mergee_contact.id },
           headers: user.create_new_auth_token, as: :json
      expect(response).to have_http_status(:success)

      delete "/api/v1/accounts/#{account.id}/contacts/#{base_contact.id}", headers: user.create_new_auth_token, as: :json
      expect(response).to have_http_status(:success)
    end

    it 'keeps blocking roles without it' do
      user = user_with_role(%w[contact_manage])
      delete "/api/v1/accounts/#{account.id}/contacts/#{base_contact.id}", headers: user.create_new_auth_token, as: :json

      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe 'template_send' do
    let(:inbox) { create(:inbox, account: account) }
    let(:conversation) { create(:conversation, account: account, inbox: inbox) }
    let(:template_params) { { name: 'cobranca', language: 'pt_BR', processed_params: {} } }

    def send_template(user)
      create(:inbox_member, inbox: inbox, user: user)
      post "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}/messages",
           params: { content: 'oi', template_params: template_params },
           headers: user.create_new_auth_token, as: :json
    end

    it 'blocks custom roles without template_send' do
      send_template(user_with_role(%w[conversation_manage]))

      expect(response).to have_http_status(:unauthorized)
    end

    it 'allows custom roles with template_send' do
      send_template(user_with_role(%w[conversation_manage template_send]))

      expect(response).to have_http_status(:success)
    end

    it 'keeps plain agents as before' do
      agent = create(:user, account: account, role: :agent)
      send_template(agent)

      expect(response).to have_http_status(:success)
    end

    it 'still lets custom roles send normal messages' do
      user = user_with_role(%w[conversation_manage])
      create(:inbox_member, inbox: inbox, user: user)
      post "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}/messages",
           params: { content: 'oi' }, headers: user.create_new_auth_token, as: :json

      expect(response).to have_http_status(:success)
    end
  end
end
