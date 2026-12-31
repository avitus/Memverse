require 'rails_helper'

RSpec.describe 'Heritage Community menu', type: :request do
  let(:member) { FactoryBot.create(:user) }

  around do |example|
    previous = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = previous
  end

  before do
    FactoryBot.create(:memverse, user: member)
    sign_in member
  end

  def open_home
    get root_path
    expect(response).to have_http_status(:ok)
    element = Nokogiri::HTML(response.body).at_css('#heritage-community-menu')
    JSON.parse(element['data-destinations'])
  end

  it 'supplies the community destinations without any highlights on a quiet week' do
    menu = open_home
    expect(menu).to eq([
      { 'label' => 'Blog', 'href' => bloggity.root_path, 'highlight' => nil },
      { 'label' => 'Forum', 'href' => thredded.root_path, 'highlight' => nil },
      { 'label' => 'Live quiz', 'href' => live_quiz_path },
      { 'label' => 'Leaderboards', 'href' => leaderboard_path }
    ])
  end

  it 'highlights first publication of an older draft for a week, including a link to the article' do
    author = FactoryBot.create(:user, admin: true)
    blog = Bloggity::Blog.create!(id: 9, title: 'Memverse Blog', url_identifier: 'main')
    article = Bloggity::BlogPost.create!(blog: blog, posted_by: author, title: 'Starting a verse',
                                         body: 'Practice notes', created_at: 1.month.ago, is_complete: false)
    expect(open_home.first['highlight']).to be_nil
    article.update!(is_complete: true)
    menu = open_home
    expect(menu.first['highlight']).to include('label' => 'New article', 'title' => article.title,
                                               'href' => bloggity.blog_blog_post_path(blog, article))
    travel 8.days do
      article.update!(title: 'Revised practice notes')
      expect(open_home.first['highlight']).to be_nil
    end
  end

  it 'highlights only a visible, pinned topic with recent activity' do
    forum_highlight = -> { open_home.find { |item| item['label'] == 'Forum' }['highlight'] }
    board = Thredded::Messageboard.create!(name: 'Discussion')
    topic = Thredded::Topic.create!(user: member, messageboard: board, title: 'Practice ideas', sticky: false)
    expect(forum_highlight.call).to be_nil
    topic.update_columns(sticky: true, last_post_at: 2.days.ago, moderation_state: :approved)
    expect(forum_highlight.call).to include('title' => topic.title, 'label' => 'Active topic',
                                                   'href' => thredded.messageboard_topic_path(board, topic))
    topic.update_column(:moderation_state, :blocked)
    expect(forum_highlight.call).to be_nil
    topic.update_columns(moderation_state: :approved, last_post_at: 8.days.ago)
    expect(forum_highlight.call).to be_nil
  end
end
