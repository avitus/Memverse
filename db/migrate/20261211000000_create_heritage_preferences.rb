# Members without a preference row use Classic, so existing accounts need no backfill.
class CreateHeritagePreferences < ActiveRecord::Migration[7.2]
  # Store one Heritage opt-in per member and remove it when the account is deleted.
  def change
    create_table :heritage_preferences do |t|
      t.references :user, type: :integer, null: false, index: { unique: true },
                          foreign_key: { on_delete: :cascade }
    end
  end
end
