require 'rails_helper'

RSpec.describe 'Heritage React Quick Start', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  def choose_preferences(translation = 'ESV')
    find('#onboarding-translation').find("option[value='#{translation}']").select_option
    click_button 'Save and continue'
    expect(page).to have_field('Minutes per day')
    select '10', from: 'Minutes per day'
    click_button 'Save and continue'
    expect(page).to have_field('Verse reference')
  end

  it 'saves preferences and five distinct starter verses before entering the existing review route' do
    user = FactoryBot.create(:user)
    verses = (1..5).map do |number|
      verse = FactoryBot.create(:verse, translation: 'ESV', chapter: 23, versenum: number)
      Popverse.create!(pop_ref: verse.ref, book: verse.book, chapter: 23, versenum: number,
                       num_users: 100 - number, esv: verse.id, esv_text: verse.text)
      verse
    end
    login_as(user, scope: :user)
    visit quick_start_path
    expect(page).to have_css('.onboarding h2:focus', text: 'Choose your translation')
    choose_preferences
    expect(user.reload).to have_attributes(translation: 'ESV', time_allocation: 10)
    expect(page).to have_css('.onboarding-popular article', count: 5)
    expect(page).to have_no_link('Start memorizing')
    verses.first(4).each { |verse| find(".onboarding-popular article", text: verse.ref).click_button "Add verse" }
    expect(page).to have_css('.onboarding-progress strong', exact_text: '4')
    expect(page).to have_no_link('Start memorizing')
    fill_in 'Verse reference', with: 'Psalm 23:1'
    expect(page).to have_css('.onboarding-verses section:first-child article', text: 'Saved in this translation')
    find(".onboarding-popular article", text: verses.last.ref).click_button "Add verse"
    expect(page).to have_css('.onboarding-progress strong', exact_text: '5')
    expect(page).to have_link('Start memorizing', href: test_verse_quick_path)
    expect(user.memverses.pluck(:verse_id)).to match_array(verses.map(&:id))
    browser = page.driver.browser
    [1200, 390, 320].each do |width|
      browser.execute_cdp('Emulation.setDeviceMetricsOverride', width: width, height: 800, deviceScaleFactor: 1, mobile: false)
      expect(page.evaluate_script('document.documentElement.scrollWidth <= innerWidth')).to be(true)
    end
    browser.execute_cdp('Emulation.clearDeviceMetricsOverride')
    visit quick_start_path
    choose_preferences
    expect(page).to have_link('Start memorizing')
    click_link 'Start memorizing'
    expect(page).to have_current_path(test_verse_quick_path)
  ensure
    browser&.execute_cdp('Emulation.clearDeviceMetricsOverride')
  end

  it 'creates missing text in the chosen language and adds it once' do
    user = FactoryBot.create(:user)
    login_as(user, scope: :user)
    visit quick_start_path
    choose_preferences('RVR')
    expect(page).to have_text('There are no popular suggestions in this translation.')
    fill_in 'Verse reference', with: 'Psalm 117:1'
    fill_in 'Verse text', with: 'Alabad a Jehová, naciones todas; pueblos todos, alabadle.'
    click_button 'Create and add verse'
    expect(page).to have_css('.onboarding-progress strong', exact_text: '1')
    expect(page).to have_css('.onboarding-verse', text: 'Saved in this translation')
    expect(user.memverses.count).to eq(1)
    expect(user.memverses.first.verse).to have_attributes(translation: 'RVR', book: 'Psalms', chapter: 117, versenum: 1)
    fill_in 'Verse reference', with: 'Psalm 117:2'
    expect(page).to have_field('Verse text', with: '')
    fill_in 'Verse reference', with: 'Psalm 117:1'
    expect(page).to have_css('.onboarding-verse', text: 'Saved in this translation')
    expect(page).to have_no_css('button[aria-label="Add verse Psalm 117:1"]')
  end
end
