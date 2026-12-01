class CreateTemplateGroups < ActiveRecord::Migration[7.1]
  # Grupos de templates do WhatsApp: quais templates (por nome ou prefixo) cada time usa e em quais caixas.
  def change
    create_table :template_groups do |t|
      t.references :account, null: false, index: true
      t.string :name, null: false
      t.text :description
      t.bigint :team_ids, array: true, null: false, default: []
      t.bigint :inbox_ids, array: true, null: false, default: []
      t.text :template_names, array: true, null: false, default: []
      t.text :name_prefixes, array: true, null: false, default: []
      t.timestamps
    end
  end
end
