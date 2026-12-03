class AddTemplatesEnabledToInboxes < ActiveRecord::Migration[7.1]
  # Coesa: a caixa pode proibir o envio de templates do WhatsApp (ligado por padrão, como hoje).
  def change
    add_column :inboxes, :templates_enabled, :boolean, default: true, null: false
  end
end
