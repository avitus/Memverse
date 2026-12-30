class CreateHeritagePreferences < ActiveRecord::Migration[7.2]
  def change
    create_table :heritage_preferences do |t|
      t.references :user, type: :integer, null: false, index: { unique: true },
                          foreign_key: { on_delete: :cascade }
    end
  end
end
