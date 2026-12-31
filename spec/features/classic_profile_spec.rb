require 'rails_helper'

RSpec.describe 'Classic profile', type: :feature, js: true do
  around do |example|
    previous = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = 'members'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = previous
  end

  let(:member) { FactoryBot.create(:user, name: 'Alex Example', translation: 'NIV') }

  before do
    member.choose_design!('classic')
    login_as(member, scope: :user)
    visit update_profile_path
    expect(page).to have_button('Try Modern')
  end

  it 'shows a single preview and carries unsaved fields across a switch without persisting them' do
    expect(page).to have_css('.cp-desktop', count: 1)
    expect(page).to have_text('You can switch back to Classic anytime.')
    expect(page).to have_no_button('Preview design')
    fill_in 'user_name', with: 'New name'
    uncheck 'Receive newsletters'
    click_button 'Try Modern'
    expect(page).to have_css('.design-choice', count: 2)
    expect(page).to have_current_path(update_profile_path)
    expect(page).to have_field('Name', with: 'New name')
    expect(page).to have_unchecked_field('Receive newsletters')
    expect(member.reload).to have_attributes(name: 'Alex Example', newsletters: true)
    expect(member).to be_heritage
    click_button 'Discard'
    expect(page).to have_field('Name', with: 'Alex Example')
    expect(page).to have_checked_field('Receive newsletters')
  end

  it 'restores edits on validation errors, allows discard, and saves only profile fields' do
    fill_in 'user_country', with: 'Invalid country'
    fill_in 'user_name', with: 'Incomplete'
    click_button 'Update Profile'
    expect(page).to have_css('.cp-edit [role=alert]')
    expect(page).to have_field('user_name', with: 'Incomplete')
    click_button 'Discard changes'
    expect(page).to have_field('user_name', with: 'Alex Example')
    fill_in 'user_name', with: 'Updated member'
    select '15 Minutes per Day', from: 'user_time_allocation'
    uncheck 'Receive newsletters'
    click_button 'Update Profile'
    expect(page).to have_text(/Profile saved successfully/i)
    expect(member.reload).to have_attributes(name: 'Updated member', time_allocation: 15, newsletters: false, translation: 'NIV')
    expect(member).not_to be_heritage
  end
end
