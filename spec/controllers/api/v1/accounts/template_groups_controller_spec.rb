require 'rails_helper'

RSpec.describe 'Template groups', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, account: account, role: :administrator) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:cobranca_team) { create(:team, account: account) }
  let(:whatsapp_channel) do
    create(:channel_whatsapp, account: account, provider: 'whatsapp_cloud', validate_provider_config: false, sync_templates: false)
  end
  let(:inbox) { whatsapp_channel.inbox }

  describe 'CRUD and enforcement' do
    it 'lets administrators manage groups and turn enforcement on' do
      post "/api/v1/accounts/#{account.id}/template_groups",
           params: { template_group: { name: 'Cobrança', team_ids: [cobranca_team.id], inbox_ids: [inbox.id],
                                       name_prefixes: ['Cobranca_'], template_names: ['coesa_energia_boleto_v1'] } },
           headers: admin.create_new_auth_token, as: :json
      expect(response).to have_http_status(:success)
      group = account.template_groups.last
      expect(group.name_prefixes).to eq(['cobranca_'])

      patch "/api/v1/accounts/#{account.id}/template_groups/enforcement",
            params: { enabled: true }, headers: admin.create_new_auth_token, as: :json
      expect(response.parsed_body['enforced']).to be(true)
      expect(account.reload.template_groups_enforced).to be(true)

      delete "/api/v1/accounts/#{account.id}/template_groups/#{group.id}", headers: admin.create_new_auth_token, as: :json
      expect(account.template_groups.count).to eq(0)
    end

    it 'blocks agents' do
      get "/api/v1/accounts/#{account.id}/template_groups", headers: agent.create_new_auth_token, as: :json

      expect(response).to have_http_status(:unauthorized)
    end

    it 'rejects teams or inboxes from another account' do
      post "/api/v1/accounts/#{account.id}/template_groups",
           params: { template_group: { name: 'X', team_ids: [create(:team).id] } },
           headers: admin.create_new_auth_token, as: :json

      expect(response).to have_http_status(:unprocessable_entity)
    end
  end

  describe 'sending templates with groups' do
    let(:conversation) { create(:conversation, account: account, inbox: inbox) }

    before do
      create(:inbox_member, inbox: inbox, user: agent)
      create(:team_member, team: cobranca_team, user: agent)
      account.template_groups.create!(name: 'Cobrança', team_ids: [cobranca_team.id], inbox_ids: [inbox.id], name_prefixes: ['cobranca_'])
    end

    def send_template(user, name)
      post "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}/messages",
           params: { content: 'oi', template_params: { name: name, language: 'pt_BR', processed_params: {} } },
           headers: user.create_new_auth_token, as: :json
    end

    it 'does not restrict anything while enforcement is off' do
      send_template(agent, 'vendas_inicio')

      expect(response).to have_http_status(:success)
    end

    context 'when enforcement is on' do
      before { account.update!(template_groups_enforced: true) }

      it 'lets agents send templates of their groups' do
        send_template(agent, 'cobranca_vencido')

        expect(response).to have_http_status(:success)
      end

      it 'blocks templates outside their groups' do
        send_template(agent, 'vendas_inicio')

        expect(response).to have_http_status(:unauthorized)
      end

      it 'keeps administrators unrestricted' do
        create(:inbox_member, inbox: inbox, user: admin)
        send_template(admin, 'vendas_inicio')

        expect(response).to have_http_status(:success)
      end

      it 'sends only the user groups in the inbox payload' do
        create(:team, account: account).tap do |other|
          account.template_groups.create!(name: 'Vendas', team_ids: [other.id], name_prefixes: ['vendas_'])
        end

        get "/api/v1/accounts/#{account.id}/inboxes", headers: agent.create_new_auth_token, as: :json

        access = response.parsed_body['payload'].find { |i| i['id'] == inbox.id }['template_access']
        expect(access['restricted']).to be(true)
        expect(access['groups'].pluck('name')).to eq(['Cobrança'])
      end
    end
  end

  describe 'syncing templates' do
    it 'lets inbox members refresh the templates' do
      create(:inbox_member, inbox: inbox, user: agent)
      allow(Channels::Whatsapp::TemplatesSyncJob).to receive(:perform_later)

      post "/api/v1/accounts/#{account.id}/inboxes/#{inbox.id}/sync_templates", headers: agent.create_new_auth_token, as: :json

      expect(response).to have_http_status(:success)
    end
  end
end
