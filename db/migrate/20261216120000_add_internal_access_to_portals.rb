class AddInternalAccessToPortals < ActiveRecord::Migration[7.1]
  # Wiki interna: portal fora da internet, lido só dentro do painel. team_ids vazio = toda a equipe.
  def change
    change_table :portals, bulk: true do |t|
      t.boolean :internal, null: false, default: false
      t.bigint :team_ids, array: true, null: false, default: []
    end
  end
end
