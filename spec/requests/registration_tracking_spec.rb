# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'OpenAI registration tracking', type: :request do
  let(:attributes) do
    { name: 'New Member', email: 'new@example.com', password: 'please', password_confirmation: 'please' }
  end

  def register(headers = {})
    post user_registration_path, params: { user: attributes }, headers: headers
  end

  before do
    allow(RegistrationConversion).to receive(:enabled?).and_return(true)
    allow(RegistrationConversion).to receive(:pixel_id).and_return('memverse-test')
  end

  %w[0 1].each do |mode|
    it "pairs the saved registration with one pixel after the redirect in design mode #{mode}" do
      allow(User).to receive(:design_mode).and_return(mode)
      get root_path, params: { oppref: 'click+123/=', utm_source: 'chatgpt' }
      expect(response.body).not_to include('registration_pixel')
      expect(cookies[:registration_click]).to be_present
      expect(cookies[:registration_click]).not_to include('click+123')
      get new_user_registration_path
      expect { register }.to change(RegistrationConversion, :count).by(1)
      event = RegistrationConversion.last
      expect(event.oppref).to eq('click+123/=')
      expect(cookies[:registration_click]).to be_blank
      expect(response).to redirect_to(root_path(oppref: event.oppref))
      follow_redirect!
      expect(response.headers['Cache-Control']).to include('no-store')
      expect(response.body).to include('registration_pixel', 'data-pixel-id="memverse-test"', %Q(data-event-id="#{event.event_id}"))
      get root_path
      expect(response.body).not_to include('registration_pixel')
      post user_session_path, params: { user: attributes.slice(:email, :password) }
      expect(RegistrationConversion.count).to eq(1)
    end
  end

  it 'ignores invalid submissions and keeps a direct signup click for the correction' do
    get new_user_registration_path, params: { oppref: 'direct' }
    post user_registration_path, params: { user: attributes.merge(email: '') }
    expect(RegistrationConversion.count).to eq(0)
    register
    expect(RegistrationConversion.sole.oppref).to eq('direct')
  end

  it 'does not let a forged or oversized click set the event ID or break registration' do
    get root_path, params: { oppref: 'x' * 4096, event_id: 'forged' }
    register
    expect(RegistrationConversion.sole.oppref).to be_nil
    expect(RegistrationConversion.sole.event_id).not_to eq('forged')
    travel 6.minutes do
      follow_redirect!
      expect(response.body).not_to include('registration_pixel')
    end
  end

  it 'leaves tracking off outside production' do
    allow(RegistrationConversion).to receive(:enabled?).and_call_original
    get root_path, params: { oppref: 'click' }
    expect(cookies[:registration_click]).to be_blank
    expect { register }.not_to change(RegistrationConversion, :count)
    follow_redirect!
    expect(response.body).not_to include('registration_pixel')
  end

  %w[Sec-GPC DNT].each do |header|
    it "respects #{header} when registering" do
      get root_path, params: { oppref: 'click' }
      expect { register(header => '1') }.not_to change(RegistrationConversion, :count)
      follow_redirect!
      expect(response.body).not_to include('registration_pixel')
    end
  end

  it 'keeps signup working when the outbox is unavailable' do
    allow(RegistrationConversion).to receive(:record!).and_raise(ActiveRecord::StatementInvalid)
    expect { register }.to change(User, :count).by(1)
    follow_redirect!
    expect(response.body).not_to include('registration_pixel')
  end
end
