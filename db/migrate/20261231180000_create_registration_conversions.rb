class CreateRegistrationConversions < ActiveRecord::Migration[7.2]
  def change
    create_table :registration_conversions do |t|
      t.string :event_id, limit: 36, null: false
      t.string :pixel_id, null: false
      t.string :oppref, limit: 2048
      t.datetime :created_at, null: false
      t.datetime :next_attempt_at, null: false

      t.index :event_id, unique: true
      t.index :next_attempt_at
    end
  end
end
