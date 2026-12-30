require 'rails_helper'

RSpec.describe 'Heritage typography', type: :feature, js: true do
  around do |example|
    previous = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = previous
  end

  it 'uses the display scale on editorial pages and the form scale on sign-in' do
    type = '[getComputedStyle(this).fontFamily.split(",")[0], getComputedStyle(this).fontSize]'
    visit root_path
    expect(find('.hero-copy h1').evaluate_script(type)).to eq(['Georgia', '48px'])
    visit new_user_session_path
    expect(find('#auth-title').evaluate_script(type)).to eq(['Georgia', '32px'])

    user = FactoryBot.create(:user, confirmed_at: Time.current)
    FactoryBot.create(:memverse, user: user)
    login_as(user, scope: :user)
    {
      root_path => '.heritage-review-home h1',
      manage_verses_path => '.mv-manage .top-heading h2',
      add_verse_path => '.av-heading h1',
      progress_path => '.heritage-page-heading h1',
      user_path(user) => '.dashboard-heading h1',
      update_profile_path => '#heritage-profile .profile-heading h1',
      passage_review_path => '.heritage-passage-heading h1'
    }.each do |path, selector|
      visit path
      expect(find(selector).evaluate_script(type)).to eq(['Georgia', '48px']), path
    end
  end
end
