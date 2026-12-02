require 'rails_helper'

# Coesa: "Ver como" na tela de Agentes — link de acesso como o agente, só para Super Admin.
RSpec.describe 'Agents impersonation link', type: :request do
  let(:account) { create(:account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:super_admin) do
    create(:super_admin).tap { |user| create(:account_user, account: account, user: user, role: :administrator) }
  end
  let(:admin) { create(:user, account: account, role: :administrator) }

  def request_link(user, target)
    post "/api/v1/accounts/#{account.id}/agents/#{target.id}/impersonation_link", headers: user.create_new_auth_token, as: :json
  end

  it 'gives a super admin a one-time sign-in link for the agent' do
    allow(ImpersonationLogger).to receive(:log)

    request_link(super_admin, agent)

    expect(response).to have_http_status(:success)
    expect(response.parsed_body['url']).to include('impersonation=true', ERB::Util.url_encode(agent.email))
    expect(ImpersonationLogger).to have_received(:log).with('link_created', hash_including(user: agent, via: 'agents_page'))
  end

  it 'blocks account administrators who are not super admins' do
    request_link(admin, agent)

    expect(response).to have_http_status(:unauthorized)
  end

  it 'blocks a super admin from creating a link for themselves' do
    request_link(super_admin, super_admin)

    expect(response).to have_http_status(:unauthorized)
  end

  it 'does not find agents of other accounts' do
    other_agent = create(:user, account: create(:account), role: :agent)
    request_link(super_admin, other_agent)

    expect(response).to have_http_status(:not_found)
  end
end
