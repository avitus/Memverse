require 'rails_helper'

RSpec.describe 'React Quick Start', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    locale = I18n.locale
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
    I18n.locale = locale
  end

  it 'requires sign-in and retains the HTML-only route' do
    get quick_start_path
    expect(response).to redirect_to(new_user_session_path)
    sign_in FactoryBot.create(:user)
    get quick_start_path, headers: { 'Accept' => 'application/json' }
    expect(response).to have_http_status(:not_acceptable)
  end

  it 'supplies the saved preferences, owned references and shared translation catalog with fallback labels' do
    user = FactoryBot.create(:user, translation: 'RVR', time_allocation: 20, language: 'Spanish')
    verse = FactoryBot.create(:verse, chapter: 117)
    FactoryBot.create(:memverse, user: user, verse: verse)
    sign_in user
    get quick_start_path
    expect(response).to have_http_status(:ok)
    config = JSON.parse(Nokogiri::HTML(response.body).at_css('#heritage-quick-start')['data-config'])
    expect(config).to include('translation' => 'RVR', 'minutes' => 20, 'owned' => [['19:117:1', verse.translation]], 'practiceUrl' => test_verse_quick_path)
    expect(config['translations'].values.flatten(1).map(&:last)).to include('NIV', 'ESV', 'RVR', 'CUV')
    expect(config['labels']['translationStep']).to eq('Choose your translation')
    expect(response.body).to include('heritage_quick_start')
    expect(Nokogiri::HTML(response.body).at_css('title').text).to eq('Quick start - Memverse')
    expect(response.body).not_to include('translation_missing')
    expect(response.body).not_to include('id="choose-translation"', 'class="tl-set"')
  end

  it 'preserves the legacy wizard outside Heritage' do
    sign_in FactoryBot.create(:user)
    ENV['MEMVERSE_HERITAGE'] = '0'
    get quick_start_path
    expect(response.body).to include('id="choose-translation"', 'id="choose-time-alloc"', 'id="choose-starting-verses"')
    expect(response.body).not_to include('heritage_quick_start', 'id="heritage-quick-start"')
  end
end
