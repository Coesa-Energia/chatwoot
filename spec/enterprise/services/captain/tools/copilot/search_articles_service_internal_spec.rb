require 'rails_helper'

# Coesa: o Copilot não revela a wiki de um time para quem não é dele.
RSpec.describe Captain::Tools::Copilot::SearchArticlesService do
  let(:account) { create(:account) }
  let(:assistant) { create(:captain_assistant, account: account) }
  let(:team) { create(:team, account: account) }
  let(:member) { create(:user, account: account, role: :agent) }
  let(:outsider) { create(:user, account: account, role: :agent) }
  let(:portal) { create(:portal, account: account, internal: true, team_ids: [team.id]) }
  let!(:article) { create(:article, account: account, portal: portal, author: member, status: :published, title: 'Guia da Maria') }

  before { create(:team_member, team: team, user: member) }

  it 'searches and reads only what the person can read' do
    { member => true, outsider => false }.each do |user, visible|
      search = described_class.new(assistant, user: user).execute(query: 'Maria')
      detail = Captain::Tools::Copilot::GetArticleService.new(assistant, user: user).execute(article_id: article.id)
      rows = Captain::Copilot::Resources::Articles.new(account: account, user: user).scope

      expect([search.include?('Guia da Maria'), detail.include?('Guia da Maria'), rows.exists?(article.id)]).to all(be(visible))
    end
  end
end
