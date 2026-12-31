require 'rails_helper'

RSpec.describe 'Heritage forum pages', type: :request do
  let(:member) { FactoryBot.create(:user, :approved) }
  let(:group) { Thredded::MessageboardGroup.create!(name: 'Community') }
  let(:board) { FactoryBot.create(:messageboard, group: group) }
  let(:topic) { FactoryBot.create(:topic, messageboard: board, user: member) }
  let!(:reply) { FactoryBot.create(:post, postable: topic, messageboard: board, user: member) }

  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  def config
    JSON.parse(Nokogiri::HTML(response.body).at_css('#heritage-forum')['data-config'])
  end

  it 'uses engine paths and renders directory, board, category, search, topic and author pages' do
    sign_in member
    2.times { |day| FactoryBot.create(:progress_report, user: member, entry_date: day.days.ago.to_date) }
    category = board.categories.create!(name: 'Practice')
    base = "/forum/#{board.to_param}"
    article = "#{base}/#{topic.to_param}"
    paths = ['/forum', "/forum/messageboard-groups/#{group.id}", base, "#{base}/category/#{category.to_param}",
             '/forum/?q=practice', "#{base}?q=practice", '/forum/unread', "#{base}/unread", article,
             "#{base}/topics/new", "#{article}/edit", "#{article}/new", "#{article}/#{reply.id}/edit",
             '/forum/preferences/edit', "#{base}/preferences/edit"]
    paths.each do |path|
      get path
      expect(response).to have_http_status(:ok), path
      expect(config.fetch('title')).to be_present, path
      expect(config.fetch('navigation').pluck('key')).not_to include('moderation')
      expect(config['description']).to be_nil if path == '/forum'
      if path == base
        expect(config.fetch('navigation').pluck('label')).to include('Unread topics', 'Board preferences')
        expect(config.fetch('boardLinks').pluck('url') & config.fetch('navigation').pluck('url')).to be_empty
      end
    end
  end

  it 'retains private recipient validation, drafts, participants and engine edit routes' do
    sign_in member
    draft = { title: 'Study partners', content: 'Practice Thursday?' }
    post '/forum/private-topics', params: { private_topic: draft }
    expect(config).to include('privatePage' => true)
    expect(response.body).to include(draft[:content], 'Please specify at least one other user.')
    recipient = FactoryBot.create(:user)
    post '/forum/private-topics', params: { private_topic: draft.merge(user_ids: [recipient.id]) }
    message = Thredded::PrivateTopic.find_by!(title: draft[:title])
    base = thredded.private_topic_path(message)
    ['/forum/private-topics', '/forum/private-topics/new', base, "#{base}/edit", "#{base}/new",
     "#{base}/#{message.posts.first.id}/edit"].each do |path|
      get path
      expect(response).to have_http_status(:ok), path
      expect(config).to include('privatePage' => true, 'description' => 'Only participants can read these messages')
    end
  end

  it 'keeps permission and error responses while providing admin and development page layouts' do
    sign_in member
    get '/forum/admin/moderation'
    expect(response).to have_http_status(:forbidden)
    expect(config.fetch('page')).to eq('error-forbidden')
    get '/forum/board-that-does-not-exist'
    expect(response).to have_http_status(:not_found)
    expect(config.fetch('page')).to eq('error-not-found')

    sign_in FactoryBot.create(:user, admin: true)
    ['/forum/messageboards/new', "/forum/messageboards/#{board.to_param}/edit", '/forum/admin/messageboard_groups/new',
     '/forum/admin/moderation', '/forum/admin/moderation/history', '/forum/admin/moderation/users',
     "/forum/admin/moderation/users/#{member.id}", '/forum/admin/moderation/activity', '/forum/theme-preview'].each do |path|
      get path
      expect(response).to have_http_status(:ok), path
      expect(config.fetch('moderationLinks').size).to eq(4)
      if path == '/forum/admin/messageboard_groups/new'
        expect(config['description']).to eq('Board groups organize related boards.')
      elsif ['/forum/messageboards/new', '/forum/admin/moderation'].include?(path)
        expect(config['description']).to be_nil
      end
    end
  end

  it 'keeps the existing forum outside Heritage' do
    ENV['MEMVERSE_HERITAGE'] = '0'
    get '/forum'
    expect(response.body).to include('thredded--container')
    expect(response.body).not_to include('id="heritage-forum"')
  end
end
