require 'rails_helper'

RSpec.describe 'Heritage React collection', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'keeps selections across pages and submits them together for deletion' do
    user = FactoryBot.create(:user, confirmed_at: Time.current)
    verses = (1..26).map do |n|
      verse = FactoryBot.create(:verse, book: 'Psalms', book_index: 19, chapter: 119, versenum: n)
      FactoryBot.create(:memverse, user: user, verse: verse)
    end
    login_as(user, scope: :user)
    visit manage_verses_path
    expect(page).to have_css('tbody tr', count: 25)
    check "mv_#{verses.first.id}"
    expect(page).to have_button('View verse')
    expect(page).to have_no_css('select[name="format"]')
    click_button 'Next', exact: true
    expect(page).to have_css('tbody tr', count: 1)
    check "mv_#{verses.last.id}"
    expect(page).to have_css('#heritage-selection-count', text: '2 selected')
    expect(page).to have_button('Show first letters')
    expect(page).to have_select('format', options: %w[Screen Print])
    dismiss_confirm('Delete 2 selected verses?') { click_button 'Delete Selected' }
    expect(user.memverses.count).to eq(26)
    accept_confirm('Delete 2 selected verses?') { click_button 'Delete Selected' }
    # Both pages have a range. Wait for the redirect before reading it.
    expect(page).to have_css('#flash-notice', text: 'Memory verses have been deleted.')
    expect(page).to have_css('#heritage-range', text: '1–24 of 24')
    expect(user.memverses.exists?(verses.first.id)).to be(false)
    expect(user.memverses.exists?(verses.last.id)).to be(false)
  end

  it 'updates a status through Rails and shows the selected verse through the native form' do
    mv = FactoryBot.create(:memverse, status: 'Learning')
    login_as(mv.user, scope: :user)
    visit manage_verses_path
    within('tbody tr') { click_button 'Pause reviews' }
    expect(page).to have_button('Resume reviews', exact: true)
    expect(mv.reload.status).to eq('Pending')
    check "mv_#{mv.id}"
    click_button 'View verse'
    expect(page).to have_current_path(memory_verse_path(mv))
  end
end
