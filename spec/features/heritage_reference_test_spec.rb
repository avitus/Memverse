require 'rails_helper'

RSpec.describe 'Heritage React Reference Test', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'saves exact and partial answers with Enter, updates the schedule and grade, and keeps practicing' do
    user = FactoryBot.create(:user, all_refs: true, ref_grade: 10)
    verse = FactoryBot.create(:verse, chapter: 117, versenum: 1)
    mv = FactoryBot.create(:memverse, user: user, verse: verse)
    login_as(user, scope: :user)
    visit test_ref_path
    expect(page).to have_css('#reference-question-heading', text: 'QUESTION 1')
    expect(page).to have_css('.reference-test-scripture', exact_text: verse.text)
    expect(page).to have_css('.reference-session [role=meter][aria-valuenow="10"]')
    expect(page).to have_no_css('.prior-questions .history-empty')
    expect(page).to have_css('.history-heading', text: '0 answered')
    expect(page).to have_css('[role=meter][aria-label="Running reference score"]')
    expect(page).to have_text('Your previous grade counts for 90% and your latest answer for 10%.')
    expect(page).to have_css('#reference-answer:focus')
    fill_in 'reference-answer', with: 'Psalm 117:1'
    find('#reference-answer').send_keys(:enter)
    expect(page).to have_css('#reference-question-heading', text: 'QUESTION 2')
    expect(page).to have_css('.reference-test-history li', text: 'Perfect!')
    expect(user.reload.ref_grade).to eq(19)
    expect(mv.reload.ref_interval).to eq(9)
    expect(mv.next_ref_test).to eq(Date.today + 9)
    expect(page).to have_css('.reference-test-summary', text: 'Your due references are complete.')
    expect(page).to have_css('#reference-answer:focus')
    fill_in 'reference-answer', with: 'Ps 117:2'
    click_button 'Check reference'
    expect(page).to have_css('#reference-question-heading', text: 'QUESTION 3')
    expect(page).to have_css('.reference-test-history li', count: 2)
    within(first('.reference-test-history li')) do
      expect(page).to have_css('.attempt-answer', text: 'Ps 117:2')
      expect(page).to have_css('.attempt-score', text: '5/10')
      expect(page).to have_text('Correct book and chapter.')
    end
    expect(page).to have_css('.reference-session [role=meter][aria-valuenow="23"]')
    expect(page).to have_css('.history-heading', text: '2 answered')
    expect(user.reload.ref_grade).to eq(23)
    expect(mv.reload.ref_interval).to eq(5)
    browser = page.driver.browser
    [1200, 390, 320].each do |width|
      browser.execute_cdp('Emulation.setDeviceMetricsOverride', width: width, height: 800, deviceScaleFactor: 1, mobile: false)
      expect(page.evaluate_script('document.documentElement.scrollWidth <= innerWidth')).to be(true)
    end
  ensure
    browser&.execute_cdp('Emulation.clearDeviceMetricsOverride')
  end

  it 'awards full credit for a lowercase reference with spaces instead of a colon' do
    user = FactoryBot.create(:user, all_refs: true, ref_grade: 10)
    verse = FactoryBot.create(:verse, book: 'John', book_index: 43, chapter: 3, versenum: 16)
    FactoryBot.create(:memverse, user: user, verse: verse)
    login_as(user, scope: :user)
    visit test_ref_path
    fill_in 'reference-answer', with: 'john 3 16'
    expect(page).to have_css('#reference-answer[data-valid="true"]')
    find('#reference-answer').send_keys(:enter)
    expect(page).to have_css('.reference-test-history .attempt-score', text: '10/10')
    expect(user.reload.ref_grade).to eq(19)
  end

  it 'accepts an alternate saved reference for identical text and records the question’s schedule' do
    user = FactoryBot.create(:user, all_refs: true, ref_grade: 10)
    first = FactoryBot.create(:memverse, user: user, verse: FactoryBot.create(:verse, chapter: 117))
    alternate = FactoryBot.create(:memverse, user: user, verse: FactoryBot.create(:verse, chapter: 118))
    alternate.update_columns(next_ref_test: Date.tomorrow)
    login_as(user, scope: :user)
    visit test_ref_path
    expect(page).to have_css('#reference-question-heading', text: 'QUESTION 1')
    fill_in 'reference-answer', with: 'Psalm 118:1'
    click_button 'Check reference'
    expect(page).to have_css('#reference-question-heading', text: 'QUESTION 2')
    expect(page).to have_css('.reference-test-history', text: 'Perfect!')
    expect(first.reload.ref_interval).to eq(9)
    expect(alternate.reload.ref_interval).to eq(6)
    expect(user.reload.ref_grade).to eq(19)
  end
end
