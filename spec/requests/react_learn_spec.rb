require 'rails_helper'

RSpec.describe 'React Learn a Verse', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    original_locale = I18n.locale
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
    I18n.locale = original_locale
  end

  it 'requires authentication and supplies escaped initial search and fallback labels' do
    get learn_path
    expect(response).to redirect_to(new_user_session_path)
    sign_in FactoryBot.create(:user, language: 'Spanish')
    query = '</div><script>alert(1)</script>'
    get learn_path, params: { verse: query }
    expect(response).to have_http_status(:ok)
    document = Nokogiri::HTML(response.body)
    config = JSON.parse(document.at_css('#heritage-learn')['data-config'])
    expect(config['query']).to eq(query)
    expect(config['labels']['title']).to eq('Learn a verse')
    expect(config['urls']).to eq('verse' => '/lookup_user_verse.json', 'passage' => '/lookup_user_passage.json', 'tag' => '/mv_tag_search.json')
    expect(document.css('script').map(&:text)).not_to include('alert(1)')
    expect(response.body).to include('heritage_learn')
    expect(response.body).not_to include('practiceState.addToQueue', 'observe_field')
  end

  it 'starts with only the three newest learning verses owned by this member' do
    user = FactoryBot.create(:user)
    # Creation assigns a status from the member's workload. Set the two states explicitly.
    saved = FactoryBot.create_list(:memverse, 4, user: user)
    saved.each { |item| item.update!(status: 'Learning') }
    FactoryBot.create(:memverse, user: user).update!(status: 'Pending')
    FactoryBot.create(:memverse)
    sign_in user
    get learn_path
    page = Nokogiri::HTML(response.body)
    config = JSON.parse(page.at_css('#heritage-learn')['data-config'])
    expect(config['initial'].pluck('id')).to eq(saved.last(3).reverse.map(&:id))
    expect(config['initial'].first['text']).to eq(saved.last.verse.text)
    expect(page.at_css('#heritage-learn-tools')).to be_present
    navigation = page.at_css('.heritage-header nav')
    expect(navigation.css('a').map(&:text)).to include('Review', 'Practice', 'My verses', 'Progress')
    expect(navigation.at_css('a[aria-current="page"]').text).to eq('Practice')
    get learn_path, params: { verse: 'Hope' }
    expect(JSON.parse(Nokogiri::HTML(response.body).at_css('#heritage-learn')['data-config'])['initial']).to be_empty
  end

  it 'keeps reference, passage and tag searches scoped to the current user without updating schedules' do
    user = FactoryBot.create(:user)
    verse = FactoryBot.create(:verse, chapter: 117, versenum: 1)
    own = FactoryBot.create(:memverse, user: user, verse: verse)
    other = FactoryBot.create(:memverse, verse: verse)
    [own, other].each { |mv| mv.tag_list.add('Hope'); mv.save! }
    saved = own.attributes.slice('next_test', 'test_interval', 'last_tested', 'attempts')
    sign_in user
    get lookup_user_verse_path(format: :json), params: { bk: 'Psalms', ch: 117, vs: 1 }
    expect(response.parsed_body['id']).to eq(own.id)
    get lookup_user_passage_path(format: :json), params: { bk: 'Psalms', ch: 117, vs_start: 1, vs_end: 3 }
    expect(response.parsed_body.map { |item| item['id'] }).to eq([own.id])
    get mv_tag_search_path(format: :json), params: { searchParams: 'Hope' }
    expect(response.parsed_body.map { |item| item['id'] }).to eq([own.id])
    expect(own.reload.attributes.slice(*saved.keys)).to eq(saved)
  end

  it 'retains the legacy learning page outside Heritage' do
    sign_in FactoryBot.create(:user)
    ENV['MEMVERSE_HERITAGE'] = '0'
    get learn_path
    expect(response).to have_http_status(:ok)
    expect(response.body).to include('practiceState.addToQueue', 'class="blankified"')
    expect(response.body).not_to include('heritage-learn', 'heritage_learn')
  end
end
