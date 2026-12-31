require 'rails_helper'

RSpec.describe 'React chapter review flow', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'selects a chapter, accepts first-letter typing, reveals verses and rates the whole chapter' do
    user = FactoryBot.create(:user, auto_work_load: false)
    passage = FactoryBot.create(:passage, user: user)
    passage.entire_chapter_flag_check
    first, last = passage.memverses.joins(:verse).order('verses.versenum').to_a
    future_date = Date.today + 7
    last.update_columns(next_test: future_date)
    login_as(user, scope: :user)
    visit pre_chapter_path
    find('.chapter-review-choices a', text: 'Psalm 117').click
    expect(page).to have_css('h1', text: 'Psalm 117:1')
    expect(page.evaluate_script('document.activeElement.id')).to eq('chapter-review-guess')
    expect(page).to have_no_css('#chapter-review-text p')
    click_button 'Show Verse'
    expect(page).to have_css('#chapter-review-text p', count: 1, text: first.verse.text)
    click_button 'Hide Verse'
    expect(page).to have_no_css('#chapter-review-text p')
    fill_in 'chapter-review-guess', with: 'p t l a y n e h a y p'
    expect(page).to have_css('.daily-review-correct', text: 'Correct')
    browser = page.driver.browser
    [1200, 390, 320].each do |width|
      browser.execute_cdp('Emulation.setDeviceMetricsOverride', width: width, height: 800, deviceScaleFactor: 1, mobile: false)
      expect(page.evaluate_script('document.documentElement.scrollWidth <= innerWidth')).to be(true)
    end
    browser.execute_cdp('Emulation.clearDeviceMetricsOverride')
    find('button[aria-label="4: Remembered - Hesitation"]').send_keys(:enter)
    expect(page).to have_css('h1', text: 'Psalm 117:2')
    expect(first.reload.attempts).to eq(1)
    expect(first.next_test).to eq(Date.today + 4)
    expect(page).to have_field('chapter-review-guess', with: '')
    expect(page.evaluate_script('document.activeElement.id')).to eq('chapter-review-guess')
    expect(page).to have_css('#chapter-review-text p', count: 1)
    click_button 'Show Verse'
    find('button[aria-label="4: Remembered - Hesitation"]').click
    expect(page).to have_css('h2', text: 'Chapter reviewed.')
    expect(page).to have_css('#chapter-review-text p', count: 2)
    expect(page).to have_no_field('chapter-review-guess')
    expect(last.reload.attempts).to eq(1)
    expect(last.next_test).to eq(future_date)
    expect(page).to have_current_path(test_chapter_path(book_chapter: 'Psalm 117'))
  ensure
    browser&.execute_cdp('Emulation.clearDeviceMetricsOverride')
  end

  it 'stops after a lost save response without advancing or submitting the rating twice' do
    user = FactoryBot.create(:user)
    passage = FactoryBot.create(:passage, user: user)
    passage.entire_chapter_flag_check
    first, last = passage.memverses.joins(:verse).order('verses.versenum').to_a
    login_as(user, scope: :user)
    visit test_chapter_path(book_chapter: 'Psalm 117')
    expect(page).to have_field('chapter-review-guess')
    page.execute_script(<<~JS)
      const original = window.fetch.bind(window);
      window.fetch = async (url, options) => {
        const response = await original(url, options);
        if (new URL(url).pathname === '/mark_test_quick') throw new Error('Lost response');
        return response;
      };
    JS
    find('button[aria-label="4: Remembered - Hesitation"]').click
    expect(page).to have_text('Your rating could not be confirmed.')
    expect(page).to have_css('h1', text: 'Psalm 117:1')
    expect(page).to have_css('button[aria-label="4: Remembered - Hesitation"]:disabled')
    expect(page).to have_link('Reload chapter review', href: test_chapter_path(book_chapter: 'Psalm 117'))
    expect(first.reload.attempts).to eq(1)
    expect(last.reload.attempts).to eq(0)
  end
end
