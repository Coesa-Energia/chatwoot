require 'rails_helper'

RSpec.describe 'Canned Responses API', type: :request do
  let(:account) { create(:account) }

  before do
    create(:canned_response, account: account, content: 'Hey {{ contact.name }}, Thanks for reaching out', short_code: 'name-short-code')
  end

  describe 'GET /api/v1/accounts/{account.id}/canned_responses' do
    context 'when it is an unauthenticated user' do
      it 'returns unauthorized' do
        get "/api/v1/accounts/#{account.id}/canned_responses"

        expect(response).to have_http_status(:unauthorized)
      end
    end

    context 'when it is an authenticated user' do
      let(:agent) { create(:user, account: account, role: :agent) }

      it 'returns all the canned responses' do
        get "/api/v1/accounts/#{account.id}/canned_responses",
            headers: agent.create_new_auth_token,
            as: :json

        expect(response).to have_http_status(:success)
        expect(response.parsed_body).to eq(account.canned_responses.as_json)
      end

      it 'returns all the canned responses the user searched for' do
        cr1 = account.canned_responses.first
        create(:canned_response, account: account, content: 'Great! Looking forward', short_code: 'short-code')
        cr2 = create(:canned_response, account: account, content: 'Thanks for reaching out', short_code: 'content-with-thanks')
        cr3 = create(:canned_response, account: account, content: 'Thanks for reaching out', short_code: 'Thanks')

        params = { search: 'thanks' }

        get "/api/v1/accounts/#{account.id}/canned_responses",
            params: params,
            headers: agent.create_new_auth_token,
            as: :json

        expect(response).to have_http_status(:success)
        expect(response.parsed_body).to eq(
          [cr3, cr2, cr1].as_json
        )
      end

      it 'ignores null bytes in the search string' do
        matching_response = create(:canned_response, account: account, content: 'Unique response', short_code: 'unique')

        get "/api/v1/accounts/#{account.id}/canned_responses",
            params: { search: "uni\0que" },
            headers: agent.create_new_auth_token,
            as: :json

        expect(response).to have_http_status(:success)
        expect(response.parsed_body).to eq([matching_response].as_json)
      end
    end
  end

  describe 'POST /api/v1/accounts/{account.id}/canned_responses' do
    context 'when it is an unauthenticated user' do
      it 'returns unauthorized' do
        post "/api/v1/accounts/#{account.id}/canned_responses"

        expect(response).to have_http_status(:unauthorized)
      end
    end

    context 'when it is an authenticated user' do
      let(:agent) { create(:user, account: account, role: :agent) }

      it 'creates a new canned response' do
        params = { short_code: 'short', content: 'content' }

        post "/api/v1/accounts/#{account.id}/canned_responses",
             params: params,
             headers: agent.create_new_auth_token,
             as: :json

        expect(response).to have_http_status(:success)
        expect(account.canned_responses.count).to eq(2)
      end
    end
  end

  describe 'PUT /api/v1/accounts/{account.id}/canned_responses/:id' do
    let(:canned_response) { CannedResponse.last }

    context 'when it is an unauthenticated user' do
      it 'returns unauthorized' do
        put "/api/v1/accounts/#{account.id}/canned_responses/#{canned_response.id}"

        expect(response).to have_http_status(:unauthorized)
      end
    end

    context 'when it is an authenticated user' do
      let(:agent) { create(:user, account: account, role: :agent) }
      let(:admin) { create(:user, account: account, role: :administrator) }

      it 'does not let an agent update a canned response' do
        put "/api/v1/accounts/#{account.id}/canned_responses/#{canned_response.id}",
            params: { short_code: 'B' },
            headers: agent.create_new_auth_token,
            as: :json

        expect(response).to have_http_status(:unauthorized)
        expect(canned_response.reload.short_code).not_to eq('B')
      end

      it 'updates an existing canned response' do
        params = { short_code: 'B' }

        put "/api/v1/accounts/#{account.id}/canned_responses/#{canned_response.id}",
            params: params,
            headers: admin.create_new_auth_token,
            as: :json

        expect(response).to have_http_status(:success)
        expect(canned_response.reload.short_code).to eq('B')
      end
    end
  end

  describe 'DELETE /api/v1/accounts/{account.id}/canned_responses/:id' do
    let(:canned_response) { CannedResponse.last }

    context 'when it is an unauthenticated user' do
      it 'returns unauthorized' do
        delete "/api/v1/accounts/#{account.id}/canned_responses/#{canned_response.id}"

        expect(response).to have_http_status(:unauthorized)
      end
    end

    context 'when it is an authenticated user' do
      let(:agent) { create(:user, account: account, role: :agent) }
      let(:admin) { create(:user, account: account, role: :administrator) }

      it 'does not let an agent destroy a canned response' do
        delete "/api/v1/accounts/#{account.id}/canned_responses/#{canned_response.id}",
               headers: agent.create_new_auth_token,
               as: :json

        expect(response).to have_http_status(:unauthorized)
        expect(CannedResponse.count).to eq(1)
      end

      it 'destroys the canned response' do
        delete "/api/v1/accounts/#{account.id}/canned_responses/#{canned_response.id}",
               headers: admin.create_new_auth_token,
               as: :json

        expect(response).to have_http_status(:success)
        expect(CannedResponse.count).to eq(0)
      end
    end
  end

  describe 'team visibility' do
    let(:agent) { create(:user, account: account, role: :agent) }
    let(:teamless_agent) { create(:user, account: account, role: :agent) }
    let(:admin) { create(:user, account: account, role: :administrator) }
    let(:sales) { create(:team, account: account, name: 'vendas') }
    let(:support) { create(:team, account: account, name: 'suporte') }
    let(:url) { "/api/v1/accounts/#{account.id}/canned_responses" }

    before do
      create(:team_member, team: sales, user: agent)
      create(:canned_response, account: account, team: sales, short_code: 'venda')
      create(:canned_response, account: account, team: support, short_code: 'ajuda')
    end

    def codes_for(user, params = {})
      get url, params: params, headers: user.create_new_auth_token, as: :json
      response.parsed_body.pluck('short_code')
    end

    def create_as(user, params)
      post url, params: { canned_response: { short_code: 'nova', content: 'oi' }.merge(params) },
                headers: user.create_new_auth_token, as: :json
    end

    it 'lists the responses without team plus the ones of the own teams' do
      expect(codes_for(agent)).to contain_exactly('name-short-code', 'venda')
      expect(codes_for(teamless_agent)).to contain_exactly('name-short-code')
      expect(codes_for(admin)).to contain_exactly('name-short-code', 'venda', 'ajuda')
    end

    it 'does not find responses of other teams in the search' do
      get url, params: { search: 'ajuda' }, headers: agent.create_new_auth_token

      expect(response.parsed_body).to be_empty
    end

    it 'assigns the team of the creator' do
      create_as(agent, team_id: nil)

      expect(CannedResponse.find_by(short_code: 'nova').team).to eq(sales)
    end

    it 'keeps the response for everyone when the creator has no team' do
      create_as(teamless_agent, {})

      expect(response).to have_http_status(:success)
      expect(CannedResponse.find_by(short_code: 'nova').team_id).to be_nil
    end

    it 'does not let an agent create for another team' do
      create_as(agent, team_id: support.id)

      expect(response).to have_http_status(:unauthorized)
    end

    it 'lets an administrator with a team create for everyone' do
      create(:team_member, team: sales, user: admin)
      create_as(admin, team_id: nil)

      expect(CannedResponse.find_by(short_code: 'nova').team_id).to be_nil
    end

    it 'lets an administrator move a response to a team' do
      canned_response = account.canned_responses.find_by(short_code: 'name-short-code')
      patch "#{url}/#{canned_response.id}", params: { canned_response: { team_id: support.id } },
                                            headers: admin.create_new_auth_token, as: :json

      expect(canned_response.reload.team).to eq(support)
    end

    it 'lets two teams use the same short code' do
      create_as(agent, short_code: 'ajuda')

      expect(response).to have_http_status(:success)
    end

    it 'makes the responses visible to everyone when the team is deleted' do
      support.destroy!

      expect(codes_for(teamless_agent)).to contain_exactly('name-short-code', 'ajuda')
    end
  end
end
