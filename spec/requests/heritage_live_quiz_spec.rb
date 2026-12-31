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

  it 'shows the selected quiz schedule, duration and number of questions' do
    Quiz.find_or_create_by!(id: 1) { |knowledge| knowledge.name = 'Knowledge Quiz'; knowledge.user = player }
    quiz.update_columns(start_time: 2.hours.from_now, quiz_length: 61)
    session.cleanup_quiz_data
    sign_in player
    get "/live_quiz/#{quiz.id}"
    page = Nokogiri::HTML(response.body)
    expect(page.css('a[href="/quiz_questions"], a[href="/submit_question"]')).to be_empty
    schedule = page.at_css('.quiz-schedule-compact')
    expect(schedule.at_css('#quiz-countdown')['data-target-time']).to eq(quiz.reload.start_time.iso8601)
    expect(schedule.text).to include('1 minute 1 second', '1 question', 'The quiz starts automatically at the scheduled time.')
    expect(schedule.css('.schedule-card, .quiz-badge, .quiz-action-compact, .quiz-footer-note a')).to be_empty
    expect(schedule.text).not_to include('20 minutes', '25 questions', 'Get Notified', 'Upcoming')
    calendar = schedule.at_css('a[download="memverse-quiz.ics"]')['href']
    event = Base64.strict_decode64(calendar.split(',').last)
    expect(event).to include("DTSTART:#{quiz.start_time.utc.strftime('%Y%m%dT%H%M%SZ')}",
                             "DTEND:#{(quiz.start_time + 61).utc.strftime('%Y%m%dT%H%M%SZ')}",
                             "URL:http://www.example.com/live_quiz/#{quiz.id}")
  end

  it 'omits the countdown and calendar when a custom quiz has no future start' do
    Quiz.find_or_create_by!(id: 1) { |knowledge| knowledge.name = 'Knowledge Quiz'; knowledge.user = player }
    quiz.update_columns(start_time: 2.hours.ago, quiz_length: 60)
    session.cleanup_quiz_data
    sign_in player
    get "/live_quiz/#{quiz.id}"
    schedule = Nokogiri::HTML(response.body).at_css('.mq-schedule')
    expect(schedule.text).to include('No quiz scheduled yet')
    expect(schedule.css('a[download], #quiz-countdown, .schedule-time-item')).to be_empty
  end

  it 'lists only available translation codes and keeps recitation answers private on reconnect' do
    FactoryBot.create(:verse, book: 'John', book_index: 43, chapter: 11, versenum: 35, translation: 'KJV', text: 'Jesus wept.')
    q = FactoryBot.create(:quiz_question, :recitation, quiz: quiz, passage: 'John 11:35')
    session.cleanup_quiz_data
    session.open_question(1, q.id, 25)
    session.restart_answer_window(1, 25)
    snapshot = session.player_question(player.id, 'KJV')
    expect(snapshot[:q_translations]).to eq(['KJV'])
    expect(snapshot).not_to have_key(:q_passages)
  ensure
    session.cleanup_quiz_data
  end

  it 'mounts the staging rehearsal with no PubNub credentials' do
    allow(Rails.env).to receive(:staging?).and_return(true)
    sign_in player
    get "/live_quiz/#{quiz.id}", params: { preview: 1 }
    page = Nokogiri::HTML(response.body)
    expect(page.css('a[href="/quiz_questions"], a[href="/submit_question"]')).to be_empty
    node = page.at_css('#heritage-live-quiz')
    config = JSON.parse(node['data-config'])
    expect(config).to include('rehearsal' => true)
    expect(config.keys).not_to include('subscribeKey', 'publishKey')
  end
end
