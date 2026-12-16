# Coesa: an article can be a whole HTML page instead of Markdown. It never runs scripts.
module HtmlPageArticle
  extend ActiveSupport::Concern

  MAX_PAGE_LENGTH = 500_000
  # Keep in sync with dashboard/helper/articleHtml.js.
  HTML_PAGE_POLICY = "script-src 'none'; object-src 'none'; frame-src https:; base-uri 'none'; form-action 'none'".freeze

  included do
    # A page carries its own styles, so it needs more room than a text.
    %i[content draft_content].each do |field|
      validates field, length: {
        maximum: ->(article) { ChatwootMarkdownRenderer.html_page?(article[field]) ? MAX_PAGE_LENGTH : ApplicationRecord::MAX_TEXT_COLUMN_LENGTH }
      }
    end
  end

  def html_page?
    ChatwootMarkdownRenderer.html_page?(content)
  end
end
