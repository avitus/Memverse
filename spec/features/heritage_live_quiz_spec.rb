require 'rails_helper'

RSpec.describe 'Heritage live quiz', type: :feature, js: true do
  let(:user) { FactoryBot.create(:user, translation: 'KJV') }
  let(:quiz) { FactoryBot.create(:live_ready_quiz) }
  let(:question) { FactoryBot.create(:quiz_question, :mcq) }
  let(:session) { QuizSession.new(quiz.id) }

  around do |example|
    old = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = old
  end

  it 'converts the weekday along with the weekly time and shows a countdown' do
    sign_in user
    Quiz.find_or_create_by!(id: 1) { |knowledge| knowledge.name = 'Knowledge Quiz'; knowledge.user = user }
    QuizSession.new(1).cleanup_quiz_data
    allow(Quiz).to receive(:next_knowledge_quiz_time).and_return(2.hours.from_now)
    page.driver.browser.execute_cdp('Emulation.setTimezoneOverride', timezoneId: 'Asia/Tokyo')
    visit '/live_quiz'
    expect(page).to have_css('#quiz-countdown b', count: 4, text: /\A\d{2}\z/)
    expect(page).to have_css('.mq-event img[alt=""]')
    expect(page).to have_link('Add to calendar')
    click_button 'How to play'
    expect(page).to have_css('dialog[open]', text: 'Follow your score')
    click_button 'Got it'
    expect(page).to have_no_css('dialog[open]')
    page.execute_script('quizSchedule.showLocalTimes()')
    within('.schedule-time-item:last-child') do
      expect(page).to have_css('.schedule-day-name', text: 'Sunday')
      expect(page).to have_css('.schedule-local', text: /8:00/)
    end
  ensure
    page.driver.browser.execute_cdp('Emulation.setTimezoneOverride', timezoneId: '')
  end

  it 'joins an open question, grades through Rails, and reveals the solution only on the answer event' do
    sign_in user
    session.cleanup_quiz_data
    session.set_quiz_status('In progress. Chat open. Wait for question.')
    session.open_question(1, question.id, 90)
    session.restart_answer_window(1, 90)
    # Stub only the external transport. The room snapshot, Rails grading and Redis are real.
    script = page.driver.browser.execute_cdp('Page.addScriptToEvaluateOnNewDocument', source: <<~JS)
      Object.defineProperty(window, 'PubNub', {configurable: true, get: () => class {
        addListener(listener) { window.testRoomListener = listener; }
        subscribe() {} removeListener() {} unsubscribeAll() {} stop() {}
      }, set() {}});
    JS
    visit "/live_quiz/#{quiz.id}"
    expect(page).to have_text(question.mc_question)
    type = '[getComputedStyle(this).fontFamily.split(",")[0], getComputedStyle(this).fontSize]'
    expect(find('.mq-reading h2').evaluate_script(type)).to eq(['Arial', '20px'])
    expect(first('.mq-reading label span').evaluate_script(type)).to eq(['Arial', '18px'])
    expect(page).to have_no_css('.mq-solution')
    find('.mq-reading label', text: question.mc_option_b, exact_text: false).click
    click_button 'Submit answer'
    expect(page).to have_text('Correct. 10 out of 10 points.')
    expect(session.get_scoreboard.first['score'].to_i).to eq(10)
    expect(page).to have_no_css('.mq-solution')
    page.execute_script("window.testRoomListener.message({channel:'quiz-#{quiz.id}',message:{meta:'answer',q_num:1,mc_answer:'B'}})")
    expect(page).to have_css('label.mq-right', text: question.mc_option_b)
    expect(page).to have_css('label.mq-right small', text: 'Correct')
    expect(page).to have_no_css('.mq-solution, [role="timer"]')
    expect(page).to have_no_button('Submit answer')
  ensure
    page.driver.browser.execute_cdp('Page.removeScriptToEvaluateOnNewDocument', identifier: script['identifier']) if script
    session.cleanup_quiz_data
  end
end
