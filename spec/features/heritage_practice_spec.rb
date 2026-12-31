require 'rails_helper'

RSpec.describe 'Heritage verse practice', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'keeps hints and retries local and advances through a passage without a rating' do
    user = FactoryBot.create(:user, auto_work_load: false, mnemonic_use: 'Always')
    first, second = [:verse, :verse2].map do |factory|
      verse = FactoryBot.create(factory, chapter: 117)
      FactoryBot.create(:memverse, user: user, verse: verse)
    end
    [first, second].each { |mv| mv.update_columns(last_tested: Date.today - 1) }
    saved = first.reload.attributes.slice('next_test', 'test_interval', 'attempts')
    login_as(user, scope: :user)
    visit drill_verse_path
    expect(page).to have_css('.practice h1', text: first.verse.ref_long)
    expect(page).to have_link('Learn a verse', href: learn_path)
    expect(page).to have_css('#practice-prompts', text: first.verse.mnemonic)
    find('.practice summary').click
    expect(page).to have_css('.practice li', count: 1, text: second.verse.ref_long)
    click_button 'Hide prompts'
    fill_in 'verseguess', with: 'p t l a y n e h a y p'
    expect(page).to have_css('.practice-echo', text: '...')
    expect(page).to have_no_text('Correct')
    fill_in 'verseguess', with: 'Praise a LORD'
    expect(page).to have_css('.practice-echo p', text: 'Praise ... LORD')
    click_button 'Show verse'
    expect(page).to have_css('#practice-answer', text: first.verse.text)
    expect(page).to have_no_css('.practice-echo')
    click_button 'Hide verse'
    expect(page).to have_field('verseguess', with: 'Praise a LORD')
    click_button 'Show verse'
    fill_in 'verseguess', with: first.verse.text
    expect(page).to have_css('.practice-echo', text: 'Correct')
    expect(page).to have_no_css('#practice-answer')
    expect(page).to have_no_button('Show verse')
    fill_in 'verseguess', with: "#{first.verse.text} extra"
    expect(page).to have_text('Check for extra words.')
    click_button 'Try again'
    expect(page).to have_field('verseguess', with: '')
    expect(page).to have_css('#verseguess:focus')
    expect(page).to have_button('Show prompts')
    expect(page).to have_button('Show verse')
    expect(first.reload.last_tested).to eq(Date.today - 1)
    click_button 'Next verse'
    # Only the next page has a prior verse. Wait for it before reading the heading.
    expect(page).to have_css('.practice-prior', text: first.verse.text)
    expect(page).to have_css('.practice h1', text: second.verse.ref_long)
    expect(page).to have_no_css('.practice summary')
    expect(first.reload.last_tested).to eq(Date.today)
    expect(first.attributes.slice(*saved.keys)).to eq(saved)
    expect(second.reload.last_tested).to eq(Date.today - 1)

    browser = page.driver.browser
    [1200, 390, 320].each do |width|
      browser.execute_cdp('Emulation.setDeviceMetricsOverride', width: width, height: 900, deviceScaleFactor: 1, mobile: false)
      expect(page.evaluate_script('document.documentElement.scrollWidth <= innerWidth')).to be(true)
    end
  ensure
    browser&.execute_cdp('Emulation.clearDeviceMetricsOverride')
  end

  it 'accepts initials without prompts and respects disabled feedback' do
    user = FactoryBot.create(:user, mnemonic_use: 'Never', show_echo: false)
    mv = FactoryBot.create(:memverse, user: user)
    mv.update_columns(last_tested: Date.today - 1, test_interval: 90)
    login_as(user, scope: :user)
    visit drill_verse_path
    expect(page).to have_no_button('Hide prompts')
    expect(page).to have_text('Feedback disabled')
    top = page.evaluate_script("document.querySelector('#verseguess').getBoundingClientRect().top")
    fill_in 'verseguess', with: 'p t l a y n e h a y p'
    expect(page).to have_css('.practice-echo', text: 'Correct')
    expect(page.evaluate_script("document.querySelector('#verseguess').getBoundingClientRect().top")).to eq(top)
    expect(page).to have_no_text(mv.verse.text)
    fill_in 'verseguess', with: 'p t'
    expect(page).to have_text('Feedback disabled')
    expect(page).to have_button('Show verse')
    click_button 'Next verse'
    expect(page).to have_css('#flash-notice', text: 'You have been through all your memory verses for today.')
  end
end
