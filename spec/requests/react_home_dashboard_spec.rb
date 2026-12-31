require 'rails_helper'

RSpec.describe 'React Home Dashboard routing', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    original_locale = I18n.locale
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
    I18n.locale = original_locale
  end

  it 'preserves the public landing page and the new-account onboarding redirect' do
    get root_path
    expect(response).to have_http_status(:ok)
    expect(response.body).not_to include('heritage-home-dashboard', 'heritage_home_dashboard')
    sign_in FactoryBot.create(:user, translation: nil)
    get root_path
    expect(response).to redirect_to(quick_start_path)
  end

  it 'keeps the legacy dashboard outside Heritage' do
    sign_in FactoryBot.create(:user, translation: 'KJV')
    ENV['MEMVERSE_HERITAGE'] = '0'
    get root_path
    expect(response).to have_http_status(:ok)
    expect(response.body).to include('Verse of the Minute')
    expect(response.body).not_to include('heritage-home-dashboard', 'heritage_home_dashboard')
  end

  it 'pluralizes review labels and supplies English fallback for untranslated locales' do
    user = FactoryBot.create(:user, all_refs: true, language: 'Spanish')
    2.times do
      verse = FactoryBot.create(:memverse, user: user)
      verse.update_columns(next_test: Date.tomorrow, next_ref_test: Date.yesterday)
    end
    sign_in user
    get root_path
    expect(response).to have_http_status(:ok)
    config = JSON.parse(Nokogiri::HTML(response.body).at_css('#heritage-home-dashboard')['data-config'])
    expect(config['cards'].last).to include('count' => 2, 'dueLabel' => 'references due',
      'actionLabel' => 'Review references', 'accessibleLabel' => 'Review 2 references due today', 'primary' => true)
    expect(config['collection']['total']).to eq(2)
  end
end
