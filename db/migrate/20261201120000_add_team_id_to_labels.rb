class AddTeamIdToLabels < ActiveRecord::Migration[7.1]
  # Etiqueta por time: team_id vazio = etiqueta global da conta (como todas as atuais).
  def change
    add_column :labels, :team_id, :bigint
    add_index :labels, :team_id
  end
end
