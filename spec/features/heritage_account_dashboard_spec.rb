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
    consistency = FactoryBot.create(:badge, name: 'Consistency', color: 'silver')
    member.badges << consistency
    FactoryBot.create(:quest, badge: consistency, level: nil, objective: 'Annual Sessions', quantity: 317)
    referrer = FactoryBot.create(:badge, name: 'Referrer', color: 'bronze')
    FactoryBot.create(:quest, badge: referrer, level: nil, objective: 'Referrals', quantity: 47)
    login_as(member, scope: :user)
    visit user_path(member)
    expect(page).to have_css('h1', exact_text: 'My dashboard')
    expect(find('#collection-title + p')).to have_text('4 verses · 2 memorized · 1 learning · 1 pending')
    expect(page).to have_css('.chapter-row', count: 2)

    expect(page).to have_text('Learn 500 verses.')
    within('.dashboard-page') do
      expect(page).to have_link('My verses', href: manage_verses_path, count: 1)
      expect(page).to have_link('Edit profile', href: update_profile_path, count: 1)
      expect(page).to have_link('Review passages', href: passage_review_path)
      expect(page).to have_css('.dashboard-stats', text: 'Days with review activity')
      expect(page).to have_css('.dashboard-stats span', exact_text: 'Accuracy test score')
      expect(page).to have_no_css('.award-line, .awards-heading p, .dashboard-heading p')
      expect(page).to have_css('.award-more', text: 'Details', count: 4)
      expect(page).to have_css('.level-panel h2', exact_text: 'Goals')
      expect(page).to have_css('p.completed-goals', text: 'Completed goals (0)')
      expect(page).to have_no_css('details.completed-goals')
      expect(page).to have_no_link('My church', visible: :all)
      find('summary', text: 'Account details').click
      expect(page).to have_text('Estimated daily review time')
    end
    browser = page.driver.browser
    [1280, 390, 320].each do |width|
      browser.execute_cdp('Emulation.setDeviceMetricsOverride', width: width, height: 900, deviceScaleFactor: 1, mobile: false)
      expect(page.evaluate_script('document.documentElement.scrollWidth <= innerWidth')).to be(true)
      columns = page.evaluate_script("getComputedStyle(document.querySelector('.dashboard-columns')).gridTemplateColumns.split(' ').length")
      expect(columns).to eq(width > 700 ? 2 : 1)
      award_columns = page.evaluate_script("getComputedStyle(document.querySelector('.awards-grid')).gridTemplateColumns.split(' ').length")
      expect(award_columns).to eq(width > 950 ? 4 : 2)
    end

    find('.award-card', text: 'Referrer').click
    expect(page).to have_css('.award-detail', text: 'Bronze 47 points')
    find('.award-card', text: 'Consistency').click
    within('.award-detail', visible: true) do
      expect(page).to have_text('Award status · Silver')
      expect(page).to have_text('Silver 317 days')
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

  it 'offers a first verse for an empty collection and review once there is a verse' do
    member = FactoryBot.create(:user)
    login_as(member, scope: :user)
    visit user_path(member)
    expect(page).to have_link('Add a verse', href: add_verse_path)
    expect(page).to have_no_css('a.heritage-primary', text: 'Review passages')
    expect(page).to have_text('No complete chapters yet.')
    FactoryBot.create(:memverse, user: member).update_column(:status, 'Learning')
    visit user_path(member)
    expect(page).to have_css('a.heritage-primary', text: 'Review passages')
  end

  it 'keeps private email, goals and personal actions off another member’s profile' do
    viewer = FactoryBot.create(:user)
    member = FactoryBot.create(:user, show_email: false)
    login_as(viewer, scope: :user)
    visit user_path(member)
    within('.dashboard-page') do
      expect(page).to have_css('h1', exact_text: member.name)
      expect(page).to have_text('No complete chapters yet.')
      expect(page).to have_no_css('.review-entry-actions, .completed-goals, .dashboard-person strong')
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
