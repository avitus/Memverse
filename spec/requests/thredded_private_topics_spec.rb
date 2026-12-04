require 'rails_helper'

RSpec.describe 'Creating a private forum topic', type: :request do
  let(:sender) { FactoryBot.create(:user) }
  let(:message) { { title: 'Practice together', content: 'Which passage are you working on?' } }

  before { sign_in sender }

  it 'keeps the draft and explains the missing recipient' do
    expect {
      post '/forum/private-topics', params: { private_topic: message }
    }.not_to change(Thredded::PrivateTopic, :count)

    expect(response).to have_http_status(:ok)
    expect(response.body).to include('Please specify at least one other user.')
    expect(response.body).to include(message[:title], message[:content])
  end

  it 'creates the topic and its first post when a recipient is supplied' do
    recipient = FactoryBot.create(:user)
    expect {
      post '/forum/private-topics', params: { private_topic: message.merge(user_ids: [recipient.id]) }
    }.to change(Thredded::PrivateTopic, :count).by(1).and change(Thredded::PrivatePost, :count).by(1)

    topic = Thredded::PrivateTopic.find_by!(title: message[:title])
    expect(topic.users).to contain_exactly(sender, recipient)
    expect(response).to redirect_to(thredded.private_topic_path(topic))
  end
end
