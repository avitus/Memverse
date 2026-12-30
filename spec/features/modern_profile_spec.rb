require 'rails_helper'

RSpec.describe 'Modern profile', type: :feature, js: true do
  around do |example|
    previous = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = 'members'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = previous
  end

  let(:member) { FactoryBot.create(:user, name: 'Alex Example', translation: 'NIV') }

  before do
    login_as(member, scope: :user)
    visit update_profile_path
    expect(page).to have_css('.design-choice', count: 2)
  end

  it 'discards edits and switches both ways only after saving' do
    expect(page).to have_button('Save changes', disabled: true)
    find('.design-choice', text: 'Classic').click
    expect(page).to have_text('Switch to Classic when you save')
    expect(member.reload).to be_heritage
    click_button 'Discard'
    expect(page).to have_css('.design-choice input[value="Modern"]:checked', visible: :all)
    expect(page).to have_button('Save changes', disabled: true)
    find('.design-choice', text: 'Classic').click
    click_button 'Save changes'
    expect(page).to have_button('Try Modern')
    expect(member.reload).not_to be_heritage
    click_button 'Try Modern'
    expect(page).to have_css('.design-choice input[value="Modern"]:checked', visible: :all)
    expect(member.reload).to be_heritage
  end

  it 'saves settings through the real form while keeping delete confirmation separate' do
    within('.profile-nav') { click_link 'Personal information', exact: false }
    fill_in 'Name', with: 'Alex Member'
    select '15 minutes per day', from: 'Daily target'
    click_button 'Save changes'
    expect(page).to have_button('Save changes', disabled: true)
    expect(page).to have_field('Name', with: 'Alex Member')
    expect(member.reload).to have_attributes(time_allocation: 15, name: 'Alex Member')
    click_button 'Delete account'
    expect(page).to have_button('Permanently delete account', disabled: true)
    fill_in 'Type DELETE to confirm', with: 'DELETE'
    expect(page).to have_button('Permanently delete account', disabled: false)
    click_button 'Cancel account deletion'
    expect(page).to have_no_field('Type DELETE to confirm')
  end
end
