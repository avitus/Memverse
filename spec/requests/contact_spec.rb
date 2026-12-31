require 'rails_helper'

RSpec.describe 'Contact and feedback', type: :request do
  around do |example|
    previous = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = 'members'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = previous
  end

  it 'directs Modern members to the feedback board and newsletter settings' do
    sign_in FactoryBot.create(:user)
    get contact_path

    expect(response).to have_http_status(:ok)
    document = Nokogiri::HTML(response.body)
    expect(document.at_css('meta[name="description"]')['content']).to include('Memverse feedback board')
    contact = document.at_css('main.contact-page')
    expect(contact.css('h1').map(&:text)).to eq(['Contact us'])
    expect(contact.at_css('a.heritage-primary')['href']).to eq('/forum/feedback')
    expect(contact.css('a').map { |link| link['href'] }).to include(
      faq_path, update_profile_path(anchor: 'privacy'),
      'https://www.facebook.com/pages/Memverse/197413925309', 'https://twitter.com/Memverse'
    )
  end

  it 'keeps the Classic contact page for signed-out visitors' do
    get contact_path

    document = Nokogiri::HTML(response.body)
    expect(document.at_css('.two-thirds-white-box a')['href']).to eq('/forum/feedback')
    expect(document.at_css('.one-third-white-box a')['href']).to eq(update_profile_path)
    expect(document.at_css('.contact-page')).to be_nil
  end
end
