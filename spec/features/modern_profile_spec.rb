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

  it 'pairs personal information and affiliations above the settings and stacks them on mobile' do
    window = page.current_window
    original_size = window.size
    window.resize_to(1280, 960)
    personal = find('#personal').native.rect
    affiliations = find('#affiliations').native.rect
    settings = find('#practice').native.rect
    expect(affiliations.y).to eq(personal.y)
    expect(affiliations.x).to be >= personal.x + personal.width
    expect(settings.y).to be >= personal.y + personal.height
    expect(settings.width).to be >= personal.width + affiliations.width

    window.resize_to(390, 844)
    personal = find('#personal').native.rect
    affiliations = find('#affiliations').native.rect
    expect(affiliations.y).to be >= personal.y + personal.height
    expect(find('#practice').native.rect.y).to be >= affiliations.y + affiliations.height
    expect(page.evaluate_script('document.documentElement.scrollWidth <= window.innerWidth')).to be(true)
  ensure
    window.resize_to(*original_size)
  end

  it 'saves settings through the real form while keeping delete confirmation separate' do
    fill_in 'Name', with: 'Alex Member'
    select '15 minutes per day', from: 'Daily target'
    click_button 'Save changes'
    expect(page).to have_css('.heritage-flash', text: 'Profile saved successfully')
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
