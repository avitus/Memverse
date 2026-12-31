require 'rails_helper'

RSpec.describe 'React progress page', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  def page_config
    get progress_path
    expect(response).to have_http_status(:ok)
    JSON.parse(Nokogiri::HTML(response.body).at_css('#heritage-progress-page')['data-config'])
  end

  it 'distinguishes empty collections, first review, and available history' do
    user = FactoryBot.create(:user, confirmed_at: Time.current)
    sign_in user
    expect(page_config.values_at('state', 'stats')).to eq(['empty', nil])
    FactoryBot.create(:memverse, user: user)
    expect(page_config.values_at('state', 'stats')).to eq(['waiting', nil])
    FactoryBot.create(:progress_report, user: user, session_complete: true)
    config = page_config
    expect(config['state']).to eq('ready')
    expect(config['stats']).to eq('memorized' => user.memorized, 'total' => 1,
                                 'sessions' => user.completed_sessions(:year), 'minutes' => user.work_load)
    expect(config['memoryUrl']).to eq(load_progress_path(format: :json))
    expect(config['consistencyUrl']).to eq(load_consistency_progress_path(format: :json))
    expect(config['yearStart']).to eq(Date.current.prev_year.iso8601)
    expect(response.body).not_to include('data-heritage-chart')
  end

  it 'keeps the legacy page when the redesign is disabled' do
    sign_in FactoryBot.create(:user, confirmed_at: Time.current)
    ENV['MEMVERSE_HERITAGE'] = '0'
    get progress_path
    expect(response).to have_http_status(:ok)
    expect(response.body).not_to include('heritage-progress-page', 'heritage_progress_react')
    expect(response.body).to include('You first need to')
  end
end
