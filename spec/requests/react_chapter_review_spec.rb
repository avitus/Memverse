require 'rails_helper'

RSpec.describe 'React Chapter Review', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    locale = I18n.locale
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
    I18n.locale = locale
  end

  def complete_chapter(**attributes)
    FactoryBot.create(:passage, **attributes).tap(&:entire_chapter_flag_check)
  end

  def config
    JSON.parse(Nokogiri::HTML(response.body).at_css('#heritage-chapter-review')['data-config'])
  end

  it 'requires sign-in and redirects missing, malformed, incomplete, and unowned chapters to the picker' do
    get pre_chapter_path
    expect(response).to redirect_to(new_user_session_path)
    get test_chapter_path, params: { book_chapter: 'Psalm 117' }
    expect(response).to redirect_to(new_user_session_path)
    user = FactoryBot.create(:user)
    complete_chapter
    FactoryBot.create(:memverse, user: user, verse: FactoryBot.create(:verse, chapter: 118))
    sign_in user
    [nil, '', 'Psalm', 'Psalm 0', 'Psalm 117', 'Psalm 118', 'Unknown 1'].each do |reference|
      get test_chapter_path, params: { book_chapter: reference }
      expect(response).to redirect_to(pre_chapter_path)
    end
  end

  it 'supplies escaped ordered chapter data, including future verses, with localized labels' do
    user = FactoryBot.create(:user, language: 'Spanish')
    passage = complete_chapter(user: user)
    first, last = passage.memverses.joins(:verse).order('verses.versenum').to_a
    last.update_columns(next_test: Date.tomorrow)
    foreign = complete_chapter
    first.verse.update_columns(text: '</div><script>alert(1)</script>')
    sign_in user
    get test_chapter_path, params: { book_chapter: 'Psalm 117' }
    expect(response).to have_http_status(:ok)
    expect(config['verses'].map { |verse| verse['id'] }).to eq([first.id, last.id])
    expect(config['verses'].map { |verse| verse['id'] } & foreign.memverses.ids).to be_empty
    expect(config['verses'].first['text']).to eq(first.verse.text)
    expect(config['labels']['showVerse']).to eq(I18n.t('memverses.test_verse_quick.show_verse', locale: :es))
    expect(config['labels']['saveError']).to eq(I18n.t('chapter_review.saveError', locale: :en))
    expect(response.body).to include('heritage_chapter_review')
    expect(response.body).not_to include('<script>alert(1)</script>', 'observe_field', 'var current_verse')
    expect(first.reload.attempts).to eq(0)
  end

  it 'lists complete active chapters and renders the empty account state' do
    user = FactoryBot.create(:user)
    sign_in user
    get pre_chapter_path
    expect(config['chapters']).to eq([])
    passage = complete_chapter(user: user)
    get pre_chapter_path
    expect(config['chapters']).to eq([{ 'reference' => 'Psalm 117', 'status' => 'Learning',
                                      'url' => test_chapter_path(book_chapter: 'Psalm 117') }])
    passage.memverses.update_all(status: 'Pending')
    get pre_chapter_path
    expect(config['chapters']).to eq([])
  end

  it 'accepts chapter names containing multiple words and numbered books' do
    user = FactoryBot.create(:user)
    sign_in user
    [['3 John', 14], ['Song of Solomon', 17]].each do |book, last|
      passage = complete_chapter(user: user, book: book, chapter: 1, last_verse: last, length: last)
      get test_chapter_path, params: { book_chapter: "#{book} 1" }
      expect(response).to have_http_status(:ok)
      expect(config['reference']).to eq("#{book} 1")
      expect(config['verses'].map { |verse| verse['id'] }).to eq(passage.memverses.joins(:verse).order('verses.versenum').ids)
    end
  end

  it 'keeps verse zero and uses the actual verse numbers' do
    user = FactoryBot.create(:user)
    passage = complete_chapter(user: user, first_verse: 0, length: 3)
    sign_in user
    get test_chapter_path, params: { book_chapter: 'Psalm 117' }
    expect(config['verses'].map { |verse| verse['number'] }).to eq([0, 1, 2])
    expect(config['verses'].map { |verse| verse['id'] }).to eq(passage.memverses.joins(:verse).order('verses.versenum').ids)
  end

  it 'retains the legacy picker and reader outside Heritage' do
    user = FactoryBot.create(:user)
    complete_chapter(user: user)
    sign_in user
    ENV['MEMVERSE_HERITAGE'] = '0'
    get pre_chapter_path
    expect(response.body).to include('chapter-tile')
    expect(response.body).not_to include('heritage-chapter-review')
    get test_chapter_path, params: { book_chapter: 'Psalm 117' }
    expect(response.body).to include('observe_field', 'var current_verse')
    expect(response.body).not_to include('heritage-chapter-review')
  end
end
