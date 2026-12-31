require 'rails_helper'

RSpec.describe 'React verse collection', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'serializes only the signed-in collection and safely escapes tag data' do
    mv = FactoryBot.create(:memverse)
    other = FactoryBot.create(:memverse)
    mv.tag_list.add('<script>alert("tag")</script>')
    mv.save!
    sign_in mv.user
    get manage_verses_path
    expect(response).to have_http_status(:ok)
    document = Nokogiri::HTML(response.body)
    config = JSON.parse(document.at_css('#heritage-manage-verses')['data-config'])
    expect(config['verses'].map { |verse| verse['id'] }).to eq([mv.id])
    expect(config['verses'].map { |verse| verse['id'] }).not_to include(other.id)
    expect(config['verses'].first['tags']).to include('<script>')
    expect(document.css('script').map(&:text).join).not_to include('alert("tag")')
    expect(config['csrf']).to be_present
    expect(config['labels']['actions']['show_selected']).to eq(I18n.t('memverses.manage_verses.show_selected'))
    expect(document.css('[data-heritage-collection], .mv-status a')).to be_empty
  end

  it 'renders an empty collection and keeps the legacy fallback' do
    sign_in FactoryBot.create(:user, confirmed_at: Time.current)
    get manage_verses_path
    config = JSON.parse(Nokogiri::HTML(response.body).at_css('#heritage-manage-verses')['data-config'])
    expect(config['verses']).to eq([])
    ENV['MEMVERSE_HERITAGE'] = '0'
    get manage_verses_path
    expect(response.body).not_to include('heritage_manage_verses', 'heritage-manage-verses')
    expect(response.body).to include('You do not have any verses')
  end
end
