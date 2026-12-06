require 'rails_helper'

RSpec.describe 'Signed-in React Community menu', type: :feature, js: true do
  around do |example|
    previous = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = previous
  end

  it 'opens and dismisses the quiet menu, then links to both eligible highlights' do
    member = FactoryBot.create(:user, admin: true)
    FactoryBot.create(:memverse, user: member)
    login_as(member, scope: :user)
    visit root_path

    menu = find('#heritage-community-menu details')
    expect(menu).not_to have_css('a')
    menu.find('summary', exact_text: 'Community').click
    expect(menu).to have_link('Blog', exact: true)
    expect(menu).to have_link('Forum', exact: true)
    menu.find_link('Blog').send_keys(:escape)
    expect(menu).to have_css('summary:focus')
    expect(menu).not_to have_css('a')
    menu.find('summary').click
    find('main h1', match: :first).click
    expect(menu).not_to have_css('a')

    blog = Bloggity::Blog.create!(id: 9, title: 'Memverse Blog', url_identifier: 'main')
    article = Bloggity::BlogPost.create!(blog: blog, posted_by: member, title: 'Starting a verse',
                                         body: 'Practice notes', is_complete: true)
    board = Thredded::Messageboard.create!(name: 'Discussion')
    topic = Thredded::Topic.create!(messageboard: board, user: member, title: 'Practice ideas', sticky: true)

    visit root_path
    find('.community-menu summary', text: 'New article').click
    within('.community-menu') do
      expect(page).to have_link(article.title, href: bloggity.blog_blog_post_path(blog, article))
      expect(page).to have_link(topic.title, href: thredded.messageboard_topic_path(board, topic))
    end
  end
end
