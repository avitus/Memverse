require 'rails_helper'

RSpec.describe 'Heritage account Dashboard', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'shows live awards and chapters in the responsive canvas layout' do
    member = FactoryBot.create(:user, name: 'Alex Morgan')
    learned = FactoryBot.create(:passage, user: member, chapter: 117)
    learning = FactoryBot.create(:passage, user: member, chapter: 23)
    [learned, learning].each { |passage| passage.update_column(:complete_chapter, true) }
    learned.memverses.update_all(status: 'Memorized')
    learning.memverses.order(:id).first.update_column(:status, 'Learning')
    learning.memverses.order(:id).last.update_column(:status, 'Pending')
    FactoryBot.create(:quest, level: member.level + 1, objective: 'Verses', qualifier: 'Memorized',
                      quantity: 500, task: 'Learn 500 verses.', badge: nil)
    member.badges << FactoryBot.create(:badge, name: 'Consistency', color: 'silver')
    login_as(member, scope: :user)
    visit user_path(member)
    expect(page).to have_css('h1', text: 'Your time in the Word.')
    expect(find('#collection-title + p')).to have_text('4 verses · 2 memorized · 1 learning · 1 pending')
    expect(page).to have_css('.chapter-row', count: 2)

    expect(page).to have_text('Learn 500 verses.')
    browser = page.driver.browser
    [1280, 390, 320].each do |width|
      browser.execute_cdp('Emulation.setDeviceMetricsOverride', width: width, height: 900, deviceScaleFactor: 1, mobile: false)
      expect(page.evaluate_script('document.documentElement.scrollWidth <= innerWidth')).to be(true)
      columns = page.evaluate_script("getComputedStyle(document.querySelector('.dashboard-columns')).gridTemplateColumns.split(' ').length")
      expect(columns).to eq(width > 700 ? 2 : 1)
      award_columns = page.evaluate_script("getComputedStyle(document.querySelector('.awards-grid')).gridTemplateColumns.split(' ').length")
      expect(award_columns).to eq(width > 950 ? 4 : 2)
    end

    find('.award-card', text: 'Consistency').click
    within('.award-detail', visible: true) do
      expect(page).to have_text('Award status · Silver')
      click_button 'Gold'
      expect(page).to have_css('[data-preview=gold][aria-pressed=true]')
      expect(page).to have_text('Award status · Silver')
      find('button[aria-label="Close award details"]').click
    end
    expect(page).to have_no_css('.award-detail')
    click_button 'By genre'
    expect(page).to have_css('table[aria-label="Verse distribution by genre"]')
    within('.chapter-tools') { click_button 'Memorized' }
    expect(page).to have_css('.chapter-row', count: 1, text: '117')
    fill_in 'heritage-chapter-search', with: '23'
    expect(page).to have_text('No chapters match.')
    click_button 'Clear filters'
    expect(page).to have_css('.chapter-row', count: 2)
    within('.chapter-tools') { click_button 'Learning' }
    expect(page).to have_css('.chapter-row', count: 1, text: '23')
  ensure
    browser&.execute_cdp('Emulation.clearDeviceMetricsOverride')
  end

  it 'keeps private email, goals and personal actions off another member’s profile' do
    viewer = FactoryBot.create(:user)
    member = FactoryBot.create(:user, show_email: false)
    login_as(viewer, scope: :user)
    visit user_path(member)
    within('.dashboard-page') do
      expect(page).to have_css('h1', exact_text: member.name)
      expect(page).to have_text('Every chapter starts with a verse.')
      expect(page).to have_no_css('.review-entry, .completed-goals, .account-links > a')
      expect(page).to have_no_link('Add verses +')
      find('summary', text: 'Account details').click
      expect(page).to have_no_text(member.email)
      expect(page).to have_no_link('Edit profile')
    end
    member.update!(show_email: true)
    visit user_path(member)
    find('summary', text: 'Account details').click
    expect(find('.account-details')).to have_text(member.email)
  end
end
