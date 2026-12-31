require 'rails_helper'

RSpec.describe 'Modern profile settings', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = 'members'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  let(:member) { FactoryBot.create(:user, name: 'Alex Example', translation: 'NIV') }
  let(:path) { "/profile/update/#{member.id}" }

  def profile_config
    JSON.parse(Nokogiri::HTML(response.body).at_css('#heritage-profile')['data-config'])
  end

  before { sign_in member }

  it 'loads the member’s real settings and allowed translations without exposing account credentials' do
    get update_profile_path
    config = profile_config
    expect(config).to include('updateUrl' => path, 'canSwitch' => true, 'deleteUrl' => user_registration_path)
    expect(config['saved']).to include('email' => member.email, 'translation' => 'NIV', 'design' => 'modern')
    expect(config['saved'].keys).to match_array(ProfileSettings::PERMITTED.map(&:to_s))
    translations = config['translations'].values.flatten(1).map(&:last)
    expect(translations).to include('NIV')
    expect(translations).not_to include('SMPB', 'SMPC')
    expect(response.body).not_to include(member.encrypted_password)
  end

  it 'switches to Classic without changing profile fields, progress or quests' do
    verse = FactoryBot.create(:memverse, user: member)
    before = [member.reload.attributes, verse.reload.attributes, member.quest_ids]
    patch path, params: { settings: { design: 'classic' } }
    expect(response).to redirect_to(update_profile_path)
    expect(member.reload).not_to be_heritage
    expect([member.attributes, verse.reload.attributes, member.quest_ids]).to eq(before)
    follow_redirect!
    expect(response.body).to include('Try Modern', 'classic-profile', 'classic_profile')
    expect(response.body).not_to include('heritage-profile', 'heritage_application')
  end

  it 'saves changed settings, ignores protected attributes and preserves untouched fields' do
    patch path, params: { settings: { time_allocation: '15', show_email: 'true', newsletters: 'false',
                                      translation: 'KJV', name: 'New name', admin: '1' } }
    expect(response).to have_http_status(:see_other)
    expect(member.reload).to have_attributes(name: 'New name', time_allocation: 15, newsletters: false,
                                             show_email: true, translation: 'KJV', admin: false, max_interval: 366)
    expect(member).to be_heritage
  end

  it 'uses the existing email reconfirmation flow' do
    original = member.email
    patch path, params: { settings: { email: 'new-address@example.com' } }
    expect(response).to redirect_to(update_profile_path)
    expect(member.reload).to have_attributes(email: original, unconfirmed_email: 'new-address@example.com')
    follow_redirect!
    expect(profile_config['unconfirmedEmail']).to eq('new-address@example.com')
  end

  it 'resolves locations and affiliations and can save changes together with a switch' do
    country = Country.find_or_create_by!(printable_name: 'United States') { |c| c.assign_attributes(name: 'UNITED STATES', iso: 'US') }
    state = AmericanState.find_or_create_by!(name: 'Maine') { |s| s.abbrev = 'ME' }
    patch path, params: { settings: { country: 'United States', american_state: 'Maine', church: 'Oak Church', group: 'Oak Group' } }
    expect(member.reload).to have_attributes(country: country, american_state: state)
    expect(member.church.name).to eq('Oak Church')
    expect(member.group).to have_attributes(name: 'Oak Group', leader: member)
    patch path, params: { settings: { country: '', church: '', group: '', design: 'classic' } }
    expect(member.reload).to have_attributes(country: nil, american_state: nil, church: nil, group: nil)
    expect(member).not_to be_heritage
  end

  it 'rolls back the entire change and returns the unsaved fields for correction' do
    edits = { email: 'invalid', group: 'Unsaved group', newsletters: 'false', design: 'classic' }
    expect { patch path, params: { settings: edits } }.not_to change(Group, :count)
    expect(response).to have_http_status(:unprocessable_entity)
    expect(profile_config['error']).to be_present
    expect(profile_config['edits']).to eq(edits.stringify_keys)
    expect(profile_config['saved']).to include('newsletters' => true, 'design' => 'modern')
    expect(member.reload).to be_heritage
  end

  it 'rejects invalid or unauthorized settings without altering the account' do
    original = member.reload.attributes
    [{ country: 'Unknown' }, { max_interval: '7' }, { translation: 'SMPB' }, { show_email: 'maybe' },
     { design: 'unknown' }, 'invalid'].each do |settings|
      patch path, params: { settings: settings }
      expect(response).to have_http_status(:unprocessable_entity)
    end
    other = FactoryBot.create(:user)
    patch "/profile/update/#{other.id}", params: { settings: { design: 'classic' } }
    expect(response).to have_http_status(:forbidden)
    expect(other.reload).to be_heritage
    expect(member.reload.attributes).to eq(original)
  end

  it 'honors a forced design and ignores stale Modern form submissions from Classic' do
    ENV['MEMVERSE_HERITAGE'] = '1'
    get update_profile_path
    expect(profile_config['canSwitch']).to be(false)
    patch path, params: { settings: { design: 'classic' } }
    expect(response).to have_http_status(:unprocessable_entity)
    expect(profile_config['error']).to eq('That site design is unavailable.')
    expect(profile_config['edits']).not_to have_key('design')
    expect(member.reload).to be_heritage
    ENV['MEMVERSE_HERITAGE'] = 'members'
    member.choose_design!('classic')
    patch path, params: { settings: { name: 'Stale edit' } }
    expect(response).to redirect_to(update_profile_path)
    expect(member.reload.name).to eq('Alex Example')
  end
end
