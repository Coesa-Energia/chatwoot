class AddMentionableToAgentBots < ActiveRecord::Migration[7.1]
  # Perfil de automação marcável com @ nas notas privadas (ex.: agente de IA que responde ao vendedor).
  def change
    add_column :agent_bots, :mentionable, :boolean, null: false, default: false
  end
end
