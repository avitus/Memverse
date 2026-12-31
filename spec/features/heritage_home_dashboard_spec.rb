require 'rails_helper'

RSpec.describe 'Heritage React Home Dashboard', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'shows the account’s real review counts and summary and preserves keyboard navigation' do
    user = FactoryBot.create(:user, all_refs: true)
    verse = FactoryBot.create(:memverse, user: user)
    verse.update_columns(status: 'Memorized', next_test: Date.yesterday, next_ref_test: nil)
    FactoryBot.create(:progress_report, user: user, entry_date: Date.today, session_complete: true)
    FactoryBot.create(:memverse)
    login_as(user, scope: :user)
    visit root_path
    expect(page).to have_css('.heritage-review-home h1', exact_text: 'Today’s review')
    expect(page).to have_css('a.review-card[aria-label="Review passages, 1 verse due today"][href="/review"]')
    expect(page).to have_css('a.review-card[aria-label="Review 1 reference due today"][href="/test_ref"]')
    expect(find('.first-due')['href']).to end_with(passage_review_path)
    expect(page).to have_no_css('summary', text: 'Other review modes', visible: :all)
    expect(all('.practice-summary dd').map(&:text)).to eq(['1 day', '1 of 1'])
    expect(find('progress')['value']).to eq('1')
    expect(find('progress')['max']).to eq('1')
    browser = page.driver.browser
    [1200, 390, 320].each do |width|
      browser.execute_cdp('Emulation.setDeviceMetricsOverride', width: width, height: 800, deviceScaleFactor: 1, mobile: false)
      expect(page.evaluate_script('document.documentElement.scrollWidth <= innerWidth')).to be(true)
    end
    browser.execute_cdp('Emulation.clearDeviceMetricsOverride')
    find('.first-due').send_keys(:enter)
    expect(page).to have_current_path(passage_review_path)

    verse.update_columns(next_test: Date.tomorrow)
    visit root_path
    expect(page).to have_css('section.review-card', text: '0 verses due')
    expect(find('.first-due')['href']).to end_with(test_ref_path)
    verse.update_columns(next_ref_test: Date.tomorrow)
    visit root_path
    expect(page).to have_css('section.review-card', count: 2)
    expect(page).to have_no_text('Review complete')
    expect(page).to have_no_link('Practice references', visible: :all)
    expect(page).to have_no_css('.heritage-review-home a, .first-due')
  ensure
    browser&.execute_cdp('Emulation.clearDeviceMetricsOverride')
  end

  it 'dismisses Account without swallowing the click on another control' do
    login_as(FactoryBot.create(:user), scope: :user)
    visit root_path

    account = find('.heritage-header-actions details')
    account.find('summary', exact_text: 'Account').click
    expect(account).to have_link('Profile settings')
    theme = find('#heritage-theme')
    previous_label = theme.text
    theme.click
    expect(account).not_to have_link('Profile settings')
    expect(theme.text).not_to eq(previous_label)
    theme.click
  end

  it 'shows completed cards without an empty progress meter for an empty collection' do
    login_as(FactoryBot.create(:user, translation: 'KJV'), scope: :user)
    visit root_path
    expect(page).to have_css('section.review-card', count: 2)
    expect(page).to have_no_text('Review complete')
    expect(page).to have_no_css('summary', text: 'Other review modes', visible: :all)
    expect(all('.practice-summary dd').map(&:text)).to eq(['0 days', '0 of 0'])
    expect(page).to have_no_css('.heritage-review-home a, .heritage-review-home progress')
  end
end
