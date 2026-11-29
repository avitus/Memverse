require 'rails_helper'

RSpec.describe 'React Daily Verse Review', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    original_locale = I18n.locale
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
    I18n.locale = original_locale
  end

  it 'passes only the signed-in account’s review data with escaped text and localized labels' do
    user = FactoryBot.create(:user, language: 'Spanish', mnemonic_use: 'Always')
    current = FactoryBot.create(:memverse, user: user)
    current.verse.update_columns(text: '</div><script>alert(1)</script>')
    other = FactoryBot.create(:memverse)
    sign_in user
    get test_verse_quick_path
    expect(response).to have_http_status(:ok)
    document = Nokogiri::HTML(response.body)
    config = JSON.parse(document.at_css('#heritage-daily-review')['data-config'])
    expect(config['current']).to include('id' => current.id, 'text' => current.verse.reload.text)
    expect(config['upcoming'].map { |verse| verse['id'] }).to eq([current.id])
    expect(config['upcoming'].map { |verse| verse['id'] }).not_to include(other.id)
    expect(config['labels']['showVerse']).to eq(I18n.t('memverses.test_verse_quick.show_verse', locale: :es))
    expect(config['labels']['saveError']).to eq(I18n.t('daily_review.saveError', locale: :en))
    expect(document.css('script').map(&:text)).not_to include('alert(1)')
    expect(response.body).to include('heritage_daily_review')
    expect(response.body).not_to include('observe_field', 'stageverses(current.id)')
  end

  it 'preserves authentication, empty-account, and completed-review redirects' do
    get test_verse_quick_path
    expect(response).to redirect_to(new_user_session_path)
    user = FactoryBot.create(:user)
    sign_in user
    get test_verse_quick_path
    expect(response).to redirect_to(add_verse_path)
    verse = FactoryBot.create(:memverse, user: user)
    verse.update_columns(next_test: Date.tomorrow)
    get test_verse_quick_path
    expect(response).to redirect_to(progress_path)
  end

  it 'retains the legacy page outside Heritage' do
    user = FactoryBot.create(:user)
    FactoryBot.create(:memverse, user: user)
    sign_in user
    ENV['MEMVERSE_HERITAGE'] = '0'
    get test_verse_quick_path
    expect(response).to have_http_status(:ok)
    expect(response.body).to include('id="test-verse-quick"', 'observe_field')
    expect(response.body).not_to include('heritage-daily-review', 'heritage_daily_review')
  end
end
