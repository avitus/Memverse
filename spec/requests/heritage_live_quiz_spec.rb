require 'rails_helper'

RSpec.describe 'Heritage quiz room bootstrap', type: :request do
  let(:player) { FactoryBot.create(:user, translation: 'KJV') }
  let(:quiz) { FactoryBot.create(:live_ready_quiz) }
  let(:session) { QuizSession.new(quiz.id) }

  around do |example|
    old = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = old
  end

  it 'returns only public question fields and remembers a previously accepted submission' do
    q = FactoryBot.create(:quiz_question, :mcq)
    session.cleanup_quiz_data
    session.set_quiz_status('In progress. Chat open. Wait for question.')
    session.open_question(3, q.id, 25)
    expect(session.player_question(player.id, 'KJV')).to be_nil
    session.restart_answer_window(3, 25)
    session.add_participant(player.id, player.name_or_login, player.login)
    session.record_answer(3, player.id, 10)
    sign_in player
    get "/live_quiz/#{quiz.id}.json"
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to include('state' => 'running')
    question = response.parsed_body.fetch('question')
    expect(question).to include('q_num' => 3, 'mc_question' => q.mc_question, 'submitted' => true)
    expect(question.keys).not_to include('mc_answer', 'q_ref', 'q_passages')
  ensure
    session.cleanup_quiz_data
  end

  it 'mounts the staging rehearsal with no PubNub credentials' do
    allow(Rails.env).to receive(:staging?).and_return(true)
    sign_in player
    get "/live_quiz/#{quiz.id}", params: { preview: 1 }
    node = Nokogiri::HTML(response.body).at_css('#heritage-live-quiz')
    config = JSON.parse(node['data-config'])
    expect(config).to include('rehearsal' => true)
    expect(config.keys).not_to include('subscribeKey', 'publishKey')
  end
end
