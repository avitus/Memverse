require 'rails_helper'

RSpec.describe 'React Reference Test', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    locale = I18n.locale
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
    I18n.locale = locale
  end

  it 'preserves authentication and the empty-pool redirect' do
    get test_ref_path
    expect(response).to redirect_to(new_user_session_path)
    sign_in FactoryBot.create(:user)
    get test_ref_path
    expect(response).to redirect_to(add_verse_path)
    expect(flash[:notice]).to include('No verses are ready for this test. Pending verses are excluded.')
  end

  it 'supplies the signed-in grade, CSRF token and fallback labels without legacy initialization' do
    user = FactoryBot.create(:user, ref_grade: 42, language: 'Spanish')
    FactoryBot.create(:memverse, user: user)
    sign_in user
    get test_ref_path
    expect(response).to have_http_status(:ok)
    document = Nokogiri::HTML(response.body)
    config = JSON.parse(document.at_css('#heritage-reference-test')['data-config'])
    expect(config).to include('grade' => 42, 'nextUrl' => '/test_next_ref.json')
    expect(config['csrf']).to be_present
    expect(config['labels']['scores']).to include('10' => 'Perfect!', '5' => 'Correct book and chapter.')
    expect(config['books']).to include('Psalm', 'John')
    expect(response.body).to include('heritage_reference_test')
    expect(response.body).not_to include('refTestState.initialize', 'new JustGage')
  end

  it 'keeps the legacy Reference Test outside Heritage' do
    user = FactoryBot.create(:user)
    FactoryBot.create(:memverse, user: user)
    sign_in user
    ENV['MEMVERSE_HERITAGE'] = '0'
    get test_ref_path
    expect(response.body).to include('refTestState.initialize', 'new JustGage')
    expect(response.body).not_to include('heritage-reference-test', 'heritage_reference_test')
  end

  it 'retains passage-start selection and continues practicing when nothing is due' do
    user = FactoryBot.create(:user, all_refs: false)
    passage = FactoryBot.create(:passage, user: user, chapter: 117)
    first, second = passage.memverses.joins(:verse).order('verses.versenum').to_a
    sign_in user
    get test_ref_path
    expect(flash[:notice]).to eq('One reference is available. This test uses the first verse of each passage.')
    get test_next_ref_path(format: :json)
    expect(response.parsed_body).to include('due_refs' => 1)
    expect(response.parsed_body['mv']['id']).to eq(first.id)
    user.update!(all_refs: true)
    get test_next_ref_path(format: :json)
    expect(response.parsed_body['due_refs']).to eq(2)
    expect([first.id, second.id]).to include(response.parsed_body['mv']['id'])
    user.memverses.update_all(next_ref_test: Date.tomorrow)
    get test_next_ref_path(format: :json)
    expect(response.parsed_body['due_refs']).to eq(0)
    expect(response.parsed_body['mv']).to be_present
  end

  it 'returns only the owner’s alternate references and preserves the existing score and grade saves' do
    user = FactoryBot.create(:user, ref_grade: 10)
    primary = FactoryBot.create(:memverse, user: user)
    alternate = FactoryBot.create(:memverse, user: user)
    foreign = FactoryBot.create(:memverse)
    alternate.update_columns(next_ref_test: Date.tomorrow)
    sign_in user
    get test_next_ref_path(format: :json)
    expect(response.parsed_body['mv']['id']).to eq(primary.id)
    expect(response.parsed_body['alt_refs']).to eq([alternate.verse.ref])
    expect(response.parsed_body['alt_refs']).not_to include(foreign.verse.ref)
    post "/score_ref/#{primary.id}/10.json"
    expect(response.parsed_body).to eq('msg' => 'Score recorded')
    expect(primary.reload.ref_interval).to eq(9)
    expect(primary.next_ref_test).to eq(Date.today + 9)
    post '/save_ref_grade/19.json'
    expect(response.parsed_body).to eq(19)
    expect(user.reload.ref_grade).to eq(19)
    saved = foreign.attributes
    post "/score_ref/#{foreign.id}/10.json"
    expect(foreign.reload.attributes).to eq(saved)
  end
end
