require 'rails_helper'

RSpec.describe 'Heritage React progress', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'renders real history and keeps chart and table ranges aligned through theme changes' do
    user = FactoryBot.create(:user, confirmed_at: Time.current)
    FactoryBot.create(:memverse, user: user)
    old_date = Date.current.prev_year - 1.day
    boundary = Date.current.prev_year
    [old_date, boundary, Date.current].each_with_index do |date, index|
      FactoryBot.create(:progress_report, user: user, entry_date: date,
                        memorized: index + 10, learning: index + 20, time_allocation: index + 2)
    end
    login_as(user, scope: :user)
    visit progress_path
    expect(page).to have_css('#heritage-progress svg')
    expect(page).to have_css('#heritage-consistency svg')
    within('section[aria-labelledby="memory-history-title"]') do
      find('summary').click
      expect(page).to have_css('tbody tr', count: 2)
      expect(page).to have_text(boundary.iso8601)
      expect(page).not_to have_text(old_date.iso8601)
      select 'All time', from: 'Show'
      expect(page).to have_css('tbody tr', count: 3)
      expect(page).to have_text(old_date.iso8601)
      expect(first('tbody tr').all('td').map(&:text)).to eq(%w[10 20 2])
    end
    page.execute_script("document.dispatchEvent(new Event('heritage:theme'))")
    expect(page).to have_css('#heritage-progress .highcharts-container', count: 1)
    expect(page).to have_css('#heritage-progress svg')
    within('section[aria-labelledby="consistency-history-title"]') do
      find('summary').click
      expect(page).to have_css('tbody tr', count: 3)
      expect(all('tbody tr').map { |row| row.find('td').text }).to eq(user.progress_reports.order(:entry_date).pluck(:consistency).map(&:to_s))
    end
  end

  it 'shows the add-verse and first-review states before history is available' do
    user = FactoryBot.create(:user, confirmed_at: Time.current)
    login_as(user, scope: :user)
    visit progress_path
    expect(page).to have_text('Start with one verse.')
    expect(page).to have_link('Add a verse', href: add_verse_path)
    expect(page).to have_no_css('.heritage-stat')
    FactoryBot.create(:memverse, user: user)
    visit progress_path
    expect(page).to have_text('Your first review is waiting.')
    expect(page).to have_no_css('#heritage-progress')
  end
end
