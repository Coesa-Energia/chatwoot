class CreateApiKeys < ActiveRecord::Migration[7.1]
  # Chaves de API com nome, permissões e validade. A chave age como o usuário que a criou, limitada às permissões
  # escolhidas. Só o hash do segredo é guardado: o valor aparece uma única vez, na criação.
  def change
    create_table :api_keys do |t|
      t.references :account, null: false, index: true
      t.references :user, null: false, index: true
      t.string :name, null: false
      t.string :token_digest, null: false, index: { unique: true }
      t.string :token_hint, null: false
      t.text :scopes, array: true, null: false, default: []
      t.datetime :expires_at
      t.datetime :last_used_at
      t.timestamps
    end
  end
end
