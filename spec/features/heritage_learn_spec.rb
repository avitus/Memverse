require 'rails_helper'

RSpec.describe 'Heritage React Learn a Verse', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'finds saved verses, advances learning levels, and keeps word positions stable without saving ratings' do
    user = FactoryBot.create(:user)
    verse = FactoryBot.create(:verse, chapter: 117, versenum: 1,
      text: 'In the beginning God created the heavens and the earth')
    mv = FactoryBot.create(:memverse, user: user, verse: verse)
    saved = mv.attributes.slice('next_test', 'last_tested', 'test_interval', 'attempts')
    login_as(user, scope: :user)
    visit learn_path
    fill_in 'learn-query', with: 'Psalm 117:1'
    expect(page).to have_css('.learn-results li', count: 1)
    within('.learn-results') { click_button 'Practice' }
    expect(page).to have_css('.learn-practice h2', text: verse.ref)
    expect(page).to have_css('.learn-exercise', exact_text: verse.text)
    4.times { click_button 'Harder' }
    expect(page).to have_css('.learn-exercise input', count: 4)
    position = "(() => { const r = document.querySelector('.learn-exercise [data-word=beginning]').getBoundingClientRect(); return [r.left, r.top, r.width]; })()"
    before = page.evaluate_script(position)
    find('input[aria-label="Blank 1"]').set('BEGINNING')
    expect(page).to have_css('.learn-exercise input', count: 3)
    after = page.evaluate_script(position)
    expect(before.zip(after).all? { |a, b| (a - b).abs < 1 }).to be(true)
    expect(page).to have_css('input[aria-label="Blank 2"]:focus')
    3.times do
      input = first('.learn-exercise input')
      word = input.find(:xpath, '..')['data-word']
      input.fill_in with: word
    end
    expect(page).to have_css('.learn-level-controls', text: 'Level 5 / 10')
    browser = page.driver.browser
    [1200, 390, 320].each do |width|
      browser.execute_cdp('Emulation.setDeviceMetricsOverride', width: width, height: 800, deviceScaleFactor: 1, mobile: false)
      expect(page.evaluate_script('document.documentElement.scrollWidth <= innerWidth')).to be(true)
    end
    expect(mv.reload.attributes.slice(*saved.keys)).to eq(saved)
  ensure
    browser&.execute_cdp('Emulation.clearDeviceMetricsOverride')
  end

  it 'searches personal tags and manages a deduplicated practice list across search results' do
    user = FactoryBot.create(:user)
    verses = (1..3).map do |number|
      verse = FactoryBot.create(:verse, chapter: 117, versenum: number)
      mv = FactoryBot.create(:memverse, user: user, verse: verse)
      mv.tag_list.add('Hope')
      mv.save!
      mv
    end
    login_as(user, scope: :user)
    visit learn_path
    fill_in 'learn-query', with: 'Hope'
    expect(page).to have_css('.learn-results li', count: 3)
    all('.learn-results button').each(&:click)
    expect(page).to have_css('.learn-queue li', count: 2)
    expect(page).to have_css('.learn-results button:disabled', count: 3)
    within('.learn-queue') { first('button').click }
    expect(page).to have_css('.learn-queue li', count: 1)
    click_button 'Next verse'
    expect(page).to have_css('.learn-practice h2', text: verses.last.verse.ref)
    expect(page).to have_css('.learn-level-controls', text: 'Level 0 / 10')
    expect(page).to have_button('Next verse', disabled: true)
  end
end
