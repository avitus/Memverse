require 'rails_helper'

RSpec.describe 'Heritage forum conversations', type: :feature, js: true do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'reads a real board and topic and submits a reply through Thredded' do
    user = FactoryBot.create(:user, :approved)
    2.times { |day| FactoryBot.create(:progress_report, user: user, entry_date: day.days.ago.to_date) }
    board = FactoryBot.create(:messageboard)
    topic = FactoryBot.create(:topic, messageboard: board, user: user)
    FactoryBot.create(:post, user: user, messageboard: board, postable: topic)
    login_as(user, scope: :user)
    visit '/forum'
    find('a.hf-board', text: board.name).click
    expect(page).to have_css('.hf-nav a', text: 'Board preferences')
    expect(page).to have_no_css('.hf-rail-block a', text: 'Unread topics')
    within('.hf-topic-row') { click_link topic.title }
    expect(page).to have_css('.hf-heading h1', text: topic.title)
    expect(page).to have_css('.hf-rail-block a', text: 'Write a reply')
    expect(page).to have_no_css('.hf-rail-block h2', exact_text: 'Conversation')
    expect(page).to have_css('.hf-post-message', text: 'This is a sample post content.')
    within('form[data-thredded-post-form]') do
      find('textarea').set('Reading the whole passage helped me.')
      find('[type="submit"]', visible: true).click
    end
    expect(page).to have_css('.hf-post-message', text: 'Reading the whole passage helped me.')
    expect(topic.posts.reload.last.user).to eq(user)
    expect(page).not_to have_link('Moderation', exact: true)
  end
end
