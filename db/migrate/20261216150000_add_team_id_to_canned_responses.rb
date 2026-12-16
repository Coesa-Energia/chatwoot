class AddTeamIdToCannedResponses < ActiveRecord::Migration[7.1]
  # Resposta pronta por time: team_id vazio = visível para todos (como todas as atuais).
  def change
    add_column :canned_responses, :team_id, :bigint
    add_index :canned_responses, :team_id
  end
end
