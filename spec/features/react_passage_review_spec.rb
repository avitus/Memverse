require 'rails_helper'

RSpec.describe 'React passage review flow', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  def complete_words
    expect(page).to have_css('input.blank-word')
    while (blank = all('.heritage-review-verse input.blank-word', minimum: 0, wait: 0).first)
      blank.send_keys(blank[:name].sub(/\W+\z/, ''))
    end
  end

  it 'requeues an unfinished passage, rates both, and saves progress before finishing' do
    user = FactoryBot.create(:user, auto_work_load: false)
    verses = [117, 118].map do |chapter|
      FactoryBot.create(:memverse, user: user, verse: FactoryBot.create(:verse, chapter: chapter, text: 'Wilderness by a river.'))
    end
    login_as(user, scope: :user)
    visit passage_review_path
    expect(page).to have_css('.passage-title', text: verses.first.passage.reference)
    expect(page).to have_css('input.blank-word:focus')
    expect(page).to have_css('.upcoming-passages', count: 1, visible: :all)
    expect(page).to have_css('.heritage-review-header details.heritage-passage-picker:not([open])')
    find('.heritage-passage-picker summary').click
    find_field('Find a passage').click
    expect(page).to have_css('.heritage-passage-picker[open]')
    find('.heritage-reading-settings summary').click
    expect(page).to have_css('.heritage-passage-picker:not([open])')
    expect(page).to have_css('.heritage-reading-settings[open]')
    find('.heritage-reading-settings summary').click
    find('.heritage-passage-picker summary').click
    fill_in 'Find a passage', with: '118'
    within('.passage-list') { click_button verses.last.passage.reference }
    expect(page).to have_css('.passage-title', text: verses.last.passage.reference)
    complete_words
    find('button[aria-label="Verse 1, 4 of 5, Good"]').click
    expect(page).to have_text('Passage reviewed.')
    expect(verses.last.reload.attempts).to eq(1)
    expect(verses.first.reload.attempts).to eq(0)
    click_button 'Next passage'
    expect(page).to have_css('.passage-title', text: verses.first.passage.reference)
    complete_words
    find('button[aria-label="Verse 1, 5 of 5, Easy"]').click
    expect(page).to have_text('Passage reviewed.')
    expect(page).to have_no_css('.heritage-passage-picker')
    click_button 'Finish and save'
    expect(page).to have_current_path(progress_path)
    report = user.progress_reports.find_by!(entry_date: Date.today)
    expect(report.reviewed).to eq(2)
    expect(report.session_complete).to be(true)
    expect(verses.map { |mv| mv.reload.attempts }).to eq([1, 1])
  end

  it 'keeps wrapped references in separate full-width rows in Other passages' do
    user = FactoryBot.create(:user, auto_work_load: false)
    [3, 4, 5].each do |chapter|
      verse = FactoryBot.create(:verse, book: '1 Thessalonians', book_index: 52, chapter: chapter, versenum: 11)
      FactoryBot.create(:memverse, user: user, verse: verse)
    end
    browser = page.driver.browser
    browser.execute_cdp('Emulation.setDeviceMetricsOverride', width: 390, height: 800, deviceScaleFactor: 1, mobile: false)
    login_as(user, scope: :user)
    visit passage_review_path
    find('.heritage-passage-picker summary').click
    panel = find('.heritage-passage-picker .upcoming')
    expect(panel.evaluate_script('this.getBoundingClientRect().right')).to be <= 390

    list = panel.find('.passage-list')
    # Force the reference onto two lines even with compact system fonts.
    list.execute_script("this.style.width = '140px'")
    first, second = list.all('button', count: 2)
    expect(first.evaluate_script('this.offsetHeight')).to be > 44
    expect(first.evaluate_script('this.offsetWidth')).to eq(list.evaluate_script('this.clientWidth'))
    first_bottom = first.evaluate_script('this.getBoundingClientRect().bottom')
    expect(first_bottom).to be <= second.evaluate_script('this.getBoundingClientRect().top')
  ensure
    browser&.execute_cdp('Emulation.clearDeviceMetricsOverride')
  end

  it 'keeps the passage and rating controls steady while a rating is saving' do
    user = FactoryBot.create(:user)
    FactoryBot.create(:memverse, user: user, verse: FactoryBot.create(:verse, chapter: 117, text: 'Wilderness by a river.'))
    login_as(user, scope: :user)
    visit passage_review_path
    complete_words

    # Hold the request so the intermediate layout is observable even on localhost.
    page.execute_script(<<~JS)
      const original = window.fetch.bind(window);
      const pending = new Promise(resolve => { window.releaseRating = resolve; });
      window.fetch = async (url, options) => {
        if (options?.method === 'PATCH') await pending;
        return original(url, options);
      };
    JS
    paragraph = find('.reading-paragraph')
    position = 'this.getBoundingClientRect().top'
    initial_top = paragraph.evaluate_script(position)
    button = find('button[aria-label="Verse 1, 4 of 5, Good"]')
    button.click
    expect(page).to have_css('.heritage-review-status', text: 'Saving your rating')
    expect(button).to be_disabled
    expect(button.evaluate_script('getComputedStyle(this).opacity')).to eq('1')
    expect(paragraph.evaluate_script(position)).to eq(initial_top)

    page.execute_script('window.releaseRating()')
    expect(page).to have_css('.saved-grade', text: '4')
    expect(paragraph.evaluate_script(position)).to eq(initial_top)
  end

  it 'recovers a lost save response without counting another attempt and keeps reading settings usable' do
    user = FactoryBot.create(:user)
    mv = FactoryBot.create(:memverse, user: user, verse: FactoryBot.create(:verse, chapter: 117, text: 'Wilderness by a river.'))
    login_as(user, scope: :user)
    visit passage_review_path
    expect(page).to have_css('input.blank-word')
    page.execute_script(<<~JS)
      const original = window.fetch.bind(window);
      let lost = false;
      window.fetch = async (url, options) => {
        const response = await original(url, options);
        if (options?.method === 'PATCH' && !lost) { lost = true; throw new Error('Lost response'); }
        return response;
      };
    JS
    complete_words
    find('button[aria-label="Verse 1, 4 of 5, Good"]').click
    expect(page).to have_text('Your rating could not be confirmed.')
    expect(page).to have_no_button('Next passage', visible: true)
    expect(mv.reload.attempts).to eq(1)
    find('button[aria-label="Verse 1, 4 of 5, Good"]').click
    expect(page).to have_css('.saved-grade', text: '4')
    expect(mv.reload.attempts).to eq(1)
    find('.heritage-reading-settings summary').click
    select 'Large', from: 'passage-reading-size'
    click_button 'Dark'
    expect(page).to have_css('body[data-reading-size="large"][data-theme="dark"]')
    click_button 'Light'
  end
end
