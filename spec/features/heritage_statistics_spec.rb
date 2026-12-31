require 'rails_helper'

RSpec.describe 'Modern community statistics', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'explores dated global counts by keyboard and keeps the chart and table in sync' do
    member = FactoryBot.create(:user)
    login_as(member, scope: :user)
    latest = Date.new(2025, 12, 30)
    [latest, latest.prev_year - 1, latest.prev_year].each_with_index do |date, index|
      DailyStats.create!(entry_date: date, memverses_memorized: 9000 + index,
                         memverses_learning: 100 + index, users_active_in_month: 1200 + index)
    end
    DailyStats.create!(entry_date: latest, segment: 'United States', users_active_in_month: 22)
    visit memverse_clock_path
    within('.clock-page') do
      expect(page).to have_css('.clock-plot svg')
      expect(page).to have_text('Dec 30, 2025 · 9,000')
      find('button', text: 'Active members').click
      expect(page).to have_text('Dec 30, 2025 · 1,200')
      find('[role=slider]').send_keys(:left)
      expect(page).to have_text('Dec 30, 2024 · 1,202')
      find('summary').click
      expect(page).to have_css('tbody tr', count: 2)
      click_button 'All time'
      expect(page).to have_css('tbody tr', count: 3)
      expect(first('tbody tr').all('td').map(&:text)).to eq(['9,000', '100', '1,200'])
      find('[role=slider]').send_keys(:home)
      expect(page).to have_text('Dec 29, 2024 · 1,201')
    end
  end
end
