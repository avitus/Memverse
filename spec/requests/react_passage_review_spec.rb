require 'rails_helper'

RSpec.describe 'React Passage Review', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    locale = I18n.locale
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
    I18n.locale = locale
  end

  it 'requires authentication and supplies escaped configuration without the legacy initializer' do
    get passage_review_path
    expect(response).to redirect_to(new_user_session_path)
    user = FactoryBot.create(:user, language: 'Spanish')
    sign_in user
    get passage_review_path
    expect(response).to have_http_status(:ok)
    document = Nokogiri::HTML(response.body)
    config = JSON.parse(document.at_css('#heritage-passage-review')['data-config'])
    expect(config).to include('dueUrl' => '/passages/due.json', 'progressUrl' => progress_path,
                             'saveProgressUrl' => save_progress_report_path(user_id: user.id))
    expect(config['csrf']).to be_present
    expect(config['labels']['ratings']).to eq(%w[Forgot Difficult Fair Good Easy])
    expect(document.at_css('#heritage-passage-tools')).to be_present
    expect(response.body).to include('heritage_passage_review')
    expect(response.body).not_to include('reviewState.initialize()', 'heritage_passage_words')
  end

  it 'keeps the legacy reader outside Heritage' do
    sign_in FactoryBot.create(:user)
    ENV['MEMVERSE_HERITAGE'] = '0'
    get passage_review_path
    expect(response.body).to include('reviewState.initialize()')
    expect(response.body).not_to include('heritage-passage-review', 'heritage_passage_review')
  end

  it 'loads only the reader’s active due passages and includes read-only context and rating receipts' do
    user = FactoryBot.create(:user)
    passage = FactoryBot.create(:passage, user: user, chapter: 117)
    first, second = passage.memverses.joins(:verse).order('verses.versenum').to_a
    second.update_columns(next_test: Date.tomorrow)
    pending = FactoryBot.create(:memverse, user: user)
    pending.update!(status: 'Pending')
    foreign = FactoryBot.create(:memverse)
    sign_in user
    get due_passages_path(format: :json)
    expect(response.parsed_body.map { |item| item['id'] }).to eq([passage.id])
    get passage_memverses_path(passage, format: :json), params: { passage_review: 1 }
    expect(response.parsed_body.map { |item| item['id'] }).to eq([first.id, second.id])
    expect(response.parsed_body.first['rating']).to eq('day' => Date.today.iso8601, 'attempt' => 0, 'quality' => nil)
    expect(response.parsed_body.last['next_test']).to eq(Date.tomorrow.iso8601)
    get passage_memverses_path(foreign.passage, format: :json), params: { passage_review: 1 }
    expect(response).to have_http_status(:not_found)
    expect(first.reload.attempts).to eq(0)
  end
end
