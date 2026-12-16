require 'rails_helper'

# Coesa: wiki interna (portal fora da internet, lido só pela equipe ou pelos times escolhidos).
RSpec.describe 'Internal portals', type: :request do
  let(:account) { create(:account) }
  let(:admin) { create(:user, account: account, role: :administrator) }
  let(:support_agent) { create(:user, account: account, role: :agent) }
  let(:seller) { create(:user, account: account, role: :agent) }
  let(:support_team) { create(:team, account: account) }
  let!(:public_portal) { create(:portal, account: account, name: 'Site') }
  let!(:support_wiki) { create(:portal, account: account, name: 'Suporte', internal: true, team_ids: [support_team.id]) }
  let!(:article) do
    create(:article, portal: support_wiki, account: account, author: admin, status: :published, title: 'Como funciona a Maria', locale: 'en')
  end

  before do
    create(:team_member, team: support_team, user: support_agent)
    create(:portal, account: account, name: 'Geral', internal: true)
  end

  def portal_names(user)
    get "/api/v1/accounts/#{account.id}/portals", headers: user.create_new_auth_token, as: :json
    response.parsed_body['payload'].pluck('name')
  end

  def read_article(user)
    get "/api/v1/accounts/#{account.id}/portals/#{support_wiki.slug}/articles/#{article.id}", headers: user.create_new_auth_token, as: :json
    response.status
  end

  it 'lists only the portals each person can read' do
    expect(portal_names(admin)).to contain_exactly('Site', 'Geral', 'Suporte')
    expect(portal_names(support_agent)).to contain_exactly('Site', 'Geral', 'Suporte')
    expect(portal_names(seller)).to contain_exactly('Site', 'Geral')
  end

  it 'opens the articles only for the chosen teams' do
    expect(read_article(support_agent)).to eq(200)
    expect(read_article(seller)).to eq(404)
  end

  it 'hides the articles of other teams from the search' do
    titles = [support_agent, seller].map do |user|
      get "/api/v1/accounts/#{account.id}/search/articles", params: { q: 'Maria' }, headers: user.create_new_auth_token, as: :json
      response.parsed_body['payload']['articles'].pluck('title')
    end

    expect(titles).to eq([['Como funciona a Maria'], []])
  end

  it 'is never served on the internet' do
    paths = ["/hc/#{support_wiki.slug}/en", "/hc/#{support_wiki.slug}/articles/#{article.slug}", "/hc/#{support_wiki.slug}/en/articles.json",
             "/hc/#{support_wiki.slug}/sitemap.xml"]
    with_modified_env(FRONTEND_URL: 'http://www.example.com') do
      paths.each do |path|
        get path
        expect(response).to have_http_status(:not_found), path
      end
    end
  end

  it 'does not answer on a custom domain' do
    support_wiki.update!(custom_domain: 'wiki.example.com')
    host! 'wiki.example.com'
    get "/hc/#{support_wiki.slug}/en"

    expect(response.body).not_to include('Como funciona a Maria')
    expect(response).not_to have_http_status(:success)
  end

  it 'lets administrators turn a portal into a team wiki and disconnects it from the inboxes' do
    inbox = create(:inbox, account: account, portal: public_portal)

    patch "/api/v1/accounts/#{account.id}/portals/#{public_portal.slug}",
          params: { portal: { internal: true, team_ids: [support_team.id] } }, headers: admin.create_new_auth_token, as: :json

    expect(response).to have_http_status(:success)
    expect(response.parsed_body).to include('internal' => true, 'team_ids' => [support_team.id])
    expect(inbox.reload.portal).to be_nil
    expect(inbox.update(portal: public_portal.reload)).to be(false)
  end

  it 'rejects teams of another account' do
    other_team = create(:team, account: create(:account))

    expect(support_wiki.update(team_ids: [other_team.id])).to be(false)
  end
end
