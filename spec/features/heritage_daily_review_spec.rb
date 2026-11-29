require 'rails_helper'

RSpec.describe 'Heritage React Daily Verse Review', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'matches typed scripture, saves ratings once, advances, and completes the session' do
    user = FactoryBot.create(:user, auto_work_load: false, mnemonic_use: 'Always')
    first = FactoryBot.create(:memverse, user: user)
    second = FactoryBot.create(:memverse, user: user)
    first.update_columns(next_test: Date.yesterday)
    attempts = first.attempts
    login_as(user, scope: :user)
    visit test_verse_quick_path
    expect(page).to have_css('.daily-review h1', text: first.verse.ref)
    click_button 'Show Verse'
    expect(page).to have_css('#daily-review-answer', text: first.verse.text)
    fill_in 'daily-review-guess', with: first.verse.text
    expect(page).to have_css('.daily-review-correct', text: 'Correct')
    expect(page).to have_no_css('#daily-review-answer', visible: true)
    browser = page.driver.browser
    [1200, 390, 320].each do |width|
      browser.execute_cdp('Emulation.setDeviceMetricsOverride', width: width, height: 800, deviceScaleFactor: 1, mobile: false)
      expect(page.evaluate_script('document.documentElement.scrollWidth <= innerWidth')).to be(true)
    end
    browser.execute_cdp('Emulation.clearDeviceMetricsOverride')
    find('button[aria-label="4: Remembered - Hesitation"]').send_keys(:enter)
    expect(page).to have_css('.daily-review h1', text: second.verse.ref)
    expect(first.reload.attempts).to eq(attempts + 1)
    expect(first.next_test).to eq(Date.today + 4)
    expect(page).to have_field('daily-review-guess', with: '')
    expect(page.evaluate_script('document.activeElement.id')).to eq('daily-review-guess')
    browser.action.key_down(:shift).key_down('=').send_keys('4').key_up('=').key_up(:shift).perform
    expect(page).to have_current_path(progress_path)
    expect(second.reload.next_test).to eq(Date.today + 4)
    expect(user.progress_reports.where(entry_date: Date.today, session_complete: true)).to exist
  ensure
    browser&.execute_cdp('Emulation.clearDeviceMetricsOverride')
  end

  it 'skips an optional verse in a passage without changing its schedule or attempts' do
    user = FactoryBot.create(:user, auto_work_load: false)
    passage = FactoryBot.create(:passage, user: user, chapter: 117, first_verse: 1, last_verse: 3)
    first, optional, last = passage.memverses.joins(:verse).order('verses.versenum').to_a
    first.update_columns(next_test: Date.yesterday)
    optional.update_columns(next_test: Date.tomorrow)
    last.update_columns(next_test: Date.today)
    saved = optional.attributes.slice('next_test', 'test_interval', 'attempts')
    login_as(user, scope: :user)
    visit test_verse_quick_path
    expect(page).to have_css('.daily-review h1', text: first.verse.ref)
    find('button[aria-label="4: Remembered - Hesitation"]').click
    expect(page).to have_css('.daily-review h1', text: optional.verse.ref)
    click_button "Skip to #{last.verse.ref} →"
    expect(page).to have_css('.daily-review h1', text: last.verse.ref)
    expect(optional.reload.attributes.slice(*saved.keys)).to eq(saved)
    expect(page).to have_css('.daily-review-prior', text: optional.verse.text)
  end
end
