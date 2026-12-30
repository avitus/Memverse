require 'rails_helper'

RSpec.describe 'Heritage preference storage', type: :model do
  # The staging app uses this table before the production app has a preference model.
  let(:preferences) do
    Class.new(ActiveRecord::Base) do
      self.table_name = 'heritage_preferences'
    end
  end

  let(:member) { FactoryBot.create(:user) }

  it 'allows at most one preference per member' do
    preferences.create!(user_id: member.id)
    expect { preferences.create!(user_id: member.id) }.to raise_error(ActiveRecord::RecordNotUnique)
  end

  it 'removes the preference on account deletion and rejects orphaned preferences' do
    preferences.create!(user_id: member.id)
    member.delete
    expect(preferences.exists?(user_id: member.id)).to be(false)
    expect { preferences.create!(user_id: member.id) }.to raise_error(ActiveRecord::InvalidForeignKey)
    expect { preferences.create!(user_id: nil) }.to raise_error(ActiveRecord::NotNullViolation)
  end
end
