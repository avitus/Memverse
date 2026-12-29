require 'rails_helper'

RSpec.describe 'Heritage React Learn a Verse', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'fades cues without shifting words or saving ratings' do
    user = FactoryBot.create(:user)
    verse = FactoryBot.create(:verse, chapter: 117, versenum: 1,
      text: 'In the beginning God created the heavens and the earth')
    mv = FactoryBot.create(:memverse, user: user, verse: verse)
    saved = mv.attributes.slice('next_test', 'last_tested', 'test_interval', 'attempts')
    login_as(user, scope: :user)
    visit learn_path
    expect(page).to have_css('h1', text: verse.ref_long)
    expect(page).to have_css('.learn-exercise', exact_text: verse.text)
    click_button 'Fill the gaps'
    expect(page).to have_css('.learn-exercise input', count: 2)
    click_button 'Show hint'
    expect(page).to have_css('.learn-feedback', text: 'Starts with b')
    expect(page.evaluate_script("getComputedStyle(document.querySelector('.learn-feedback')).float")).to eq('none')
    position = "(() => { const r = document.querySelector('.learn-exercise [data-word=beginning]').getBoundingClientRect(); return [r.left, r.top, r.width]; })()"
    before = page.evaluate_script(position)
    find('input[aria-label="Blank 1"]').set('BEGINNING')
    expect(page).to have_css('.learn-exercise input', count: 1)
    after = page.evaluate_script(position)
    expect(before.zip(after).all? { |a, b| (a - b).abs < 1 }).to be(true)
    expect(page).to have_css('input[aria-label="Blank 2"]:focus')
    find('input[aria-label="Blank 2"]').set('heavens')
    click_button 'Retry without hints'
    expect(page).to have_css('.learn-exercise input', count: 1)
    find('input[aria-label="Blank 1"]').set('beginning')
    click_button 'Try first letters'
    expect(page).to have_css('.learn-exercise input', count: 10)
    browser = page.driver.browser
    [1200, 390, 320].each do |width|
      browser.execute_cdp('Emulation.setDeviceMetricsOverride', width: width, height: 800, deviceScaleFactor: 1, mobile: false)
      expect(page.evaluate_script('document.documentElement.scrollWidth <= innerWidth')).to be(true)
    end
    click_button 'Recall'
    fill_in 'learn-recall', with: verse.text
    click_button 'Check verse'
    expect(page).to have_text('Every word correct from memory.')
    expect(mv.reload.attributes.slice(*saved.keys)).to eq(saved)
  ensure
    browser&.execute_cdp('Emulation.clearDeviceMetricsOverride')
  end

  it 'finds saved verses by reference and tag, then returns to a deferred verse without revealing it' do
    user = FactoryBot.create(:user)
    verses = (1..3).map do |number|
      verse = FactoryBot.create(:verse, chapter: 117, versenum: number)
      mv = FactoryBot.create(:memverse, user: user, verse: verse)
      mv.tag_list.add('Hope')
      mv.save!
      verse
    end
    login_as(user, scope: :user)
    visit learn_path(verse: 'Psalm 117:1')
    within('.learn-results') { click_button 'Practice' }
    click_button 'Add verse'
    fill_in 'learn-query', with: 'Hope'
    expect(page).to have_css('.learn-results li', count: 3)
    within('.learn-results') { all('button', text: 'Add', exact_text: true).each(&:click) }
    expect(page).to have_css('.learn-results button:disabled', count: 3)
    fill_in 'learn-query', with: ''
    expect(page).to have_css('.learn-queue li', count: 3)
    first('.learn-queue button[aria-label^="Remove"]').click
    expect(page).to have_css('.learn-queue li', count: 2)
    find('dialog button[aria-label="Close"]').click
    click_button 'Skip to recall'
    fill_in 'learn-recall', with: 'Praise'
    click_button 'Check verse'
    expect(page).to have_css('mark')
    click_button 'Retry after 1 verse'
    click_button 'Skip to recall'
    fill_in 'learn-recall', with: verses.last.text
    click_button 'Check verse'
    click_button 'Next verse'
    expect(page).to have_css('h1', text: verses.first.ref)
    expect(page).to have_field('learn-recall', with: '')
    expect(page).not_to have_text(verses.first.text)
  end
end
