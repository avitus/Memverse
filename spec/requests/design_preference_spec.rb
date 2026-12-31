require 'rails_helper'

RSpec.describe 'Member design preference', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = 'members'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  def existing_member
    ENV['MEMVERSE_HERITAGE'] = '0'
    FactoryBot.create(:user, translation: 'NIV')
  ensure
    ENV['MEMVERSE_HERITAGE'] = 'members'
  end

  it 'uses Classic for returning visitors and Heritage for registration and new members' do
    get new_user_session_path
    expect(response.body).not_to include('mv-heritage', 'name="viewport"')
    get new_user_registration_path
    expect(response.body).to include('mv-heritage', 'name="viewport"')
    post user_registration_path, params: { user: { name: 'A new member', email: 'new@example.com',
                                                  password: 'please12', password_confirmation: 'please12' } }
    member = User.find_by!(email: 'new@example.com')
    expect(member).to be_heritage
    member.confirm
    sign_in member
    get update_profile_path
    expect(response.body).to include('heritage-profile')
  end

  it 'lets existing members switch both ways without affecting another account' do
    member = existing_member
    other = existing_member
    sign_in member
    original = member.reload.attributes
    get update_profile_path
    expect(response.body).to include('classic-profile', 'classic_profile', 'Try Modern', 'Experimental - Use with Caution!', 'name="viewport"')
    expect(response.body).not_to include('heritage_application')
    2.times { patch profile_design_path, params: { design: 'heritage', id: other.id } }
    expect(member.reload).to be_heritage
    expect(other.reload).not_to be_heritage
    follow_redirect!
    expect(response.body).to include('heritage-profile', 'name="viewport"')
    2.times { patch profile_design_path, params: { design: 'classic' } }
    expect(member.reload).not_to be_heritage
    expect(member.attributes).to eq(original)
  end

  it 'carries unfinished Classic changes to Modern only as a draft for the current request' do
    member = existing_member
    sign_in member
    original = member.reload.attributes
    draft = { name: 'Unsaved name', newsletters: 'false', country: 'Canada' }
    patch profile_design_path, params: { design: 'heritage', draft: draft.merge(admin: '1', design: 'classic') }
    expect(response).to have_http_status(:ok)
    expect(member.reload).to be_heritage
    expect(member.attributes).to eq(original)
    config = JSON.parse(Nokogiri::HTML(response.body).at_css('#heritage-profile')['data-config'])
    expect(config['edits']).to eq(draft.stringify_keys)
    expect(config['saved']).to include('name' => member.name, 'design' => 'modern')
    get update_profile_path
    expect(response.body).not_to include('Unsaved name', 'classic_profile')
  end

  it 'rejects malformed drafts before opting in' do
    member = existing_member
    sign_in member
    patch profile_design_path, params: { design: 'heritage', draft: 'invalid' }
    expect(response).to have_http_status(:unprocessable_entity)
    expect(member.reload).not_to be_heritage
  end

  it 'restricts Classic edits to the signed-in Classic account and checks its active design' do
    member = existing_member
    other = existing_member
    sign_in member
    edits = { classic_settings: { newsletters: 'false', admin: '1', name: 'Updated name', design: 'heritage' } }
    patch "/profile/update/#{other.id}", params: edits
    expect(response).to have_http_status(:forbidden)
    patch "/profile/update/#{member.id}", params: edits
    expect(response).to redirect_to(update_profile_path)
    expect(member.reload).to have_attributes(admin: false, name: 'Updated name', newsletters: false, translation: 'NIV')
    expect(member).not_to be_heritage
    patch "/profile/update/#{member.id}", params: { classic_settings: { country: 'Invalid country', name: 'Invalid edit' } }
    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.body).to include('classic-profile', 'Invalid edit')
    expect(member.reload.name).to eq('Updated name')
    member.choose_design!('heritage')
    patch "/profile/update/#{member.id}", params: { classic_settings: { name: 'Stale edit' } }
    expect(response).to redirect_to(update_profile_path)
    expect(member.reload.name).to eq('Updated name')
  end

  it 'preserves Classic navigation, filtering, inline tags, help and review until opt-in' do
    member = existing_member
    mv = FactoryBot.create(:memverse, user: member)
    sign_in member
    get memory_verse_path(mv)
    expect(response.body).to include('Prev Verse', 'Next Verse', 'edit_mv')
    post add_tag_path, params: { id: mv.id, value: 'two words, grace' }
    expect(mv.reload.tags.pluck(:name)).to contain_exactly('Two Words', 'Grace')
    post remove_verse_tag_path, params: { id: mv.tags.find_by!(name: 'Grace').id, mv: mv.id }
    expect(response).to redirect_to(memory_verse_path(mv))
    expect(mv.reload.tags.pluck(:name)).to eq(['Two Words'])
    get manage_verses_path
    expect(response.body).to include('value="Filter verses"', 'filtersetup();')
    get faq_path
    expect(response.body).to include('List of Frequently Asked Questions')
    get passage_review_path
    expect(response.body).to include('reviewState.initialize()', 'Upcoming Passages')
    expect(response.body).not_to include('name="viewport"', 'heritage_passage_review')
  end

  it 'keeps the original blog templates for Classic even after a Heritage visit' do
    member = existing_member
    blog = Bloggity::Blog.create!(title: 'Memverse Blog', url_identifier: 'main')
    author = FactoryBot.create(:user, admin: true)
    Bloggity::BlogPost.create!(blog: blog, posted_by: author, title: 'News', body: 'Practice.', is_complete: true)
    sign_in member
    patch profile_design_path, params: { design: 'heritage' }
    get "/blog/#{blog.id}"
    expect(response.body).to include('The Memverse journal', 'heritage-article-taxonomy')
    get '/update_profile'
    expect(response.body).to include('heritage-profile')
    patch profile_design_path, params: { design: 'classic' }
    expect(response).to redirect_to(update_profile_path)
    get "/blog/#{blog.id}"
    expect(response.body).to include('Posted on', 'No comments')
    expect(response.body).not_to include('The Memverse journal', 'heritage-article-taxonomy')
  end

  it 'keeps design preferences out of the admin navigation and user editor' do
    expect(RailsAdmin::Config.models.map(&:abstract_model).map(&:model_name)).not_to include('HeritagePreference')
    expect(RailsAdmin::Config.model(User).edit.fields.map(&:name)).not_to include(:heritage_preference)
  end

  it 'keeps the account API identical across an opt-in and a disabled rollout' do
    member = existing_member
    client = Doorkeeper::Application.create!(name: 'Test app', redirect_uri: 'https://example.test/callback')
    token = Doorkeeper::AccessToken.create!(application: client, resource_owner_id: member.id, scopes: 'public')
    headers = { 'Authorization' => "Bearer #{token.token}" }
    get '/api/v1/me', headers: headers
    expect(response).to have_http_status(:ok)
    before = response.parsed_body
    expect(before.fetch('response')).not_to have_key('heritage')
    member.choose_design!('heritage')
    get '/api/v1/me', headers: headers
    expect(response.parsed_body).to eq(before)
    ENV['MEMVERSE_HERITAGE'] = '0'
    get '/api/v1/me', headers: headers
    expect(response.parsed_body).to eq(before)
    sign_in member
    get update_profile_path
    expect(response.body).not_to include('Try Modern', 'heritage-profile', 'classic-profile', 'classic_profile', 'name="viewport"')
    expect(response.body).to include('edit-profile-form')
    patch profile_design_path, params: { design: 'classic' }
    expect(response).to have_http_status(:not_found)
    expect(member.reload).to be_heritage
  end

  it 'rejects anonymous and invalid choices' do
    member = existing_member
    patch profile_design_path, params: { design: 'heritage', id: member.id }
    expect(response).to redirect_to(new_user_session_path)
    sign_in member
    patch profile_design_path, params: { design: 'invalid' }
    expect(response).to have_http_status(:unprocessable_entity)
    expect(member.reload).not_to be_heritage
  end
end
