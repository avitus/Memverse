# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Google Ads registration tracking', type: :request do
  let(:attributes) do
    { name: 'New Member', email: 'new@example.com', password: 'please', password_confirmation: 'please' }
  end

  def register(headers = {})
    post user_registration_path, params: { user: attributes }, headers: headers
  end

  def tags
    Nokogiri::HTML(response.body).css('head script[src*="google_ads_registration"]')
  end

  it 'does not load the Google tag outside production' do
    get root_path, params: { gclid: 'click' }
    expect(tags).to be_empty
    register
    follow_redirect!
    expect(tags).to be_empty
  end

  context 'with production measurement enabled' do
    before { allow(Rails.env).to receive(:production?).and_return(true) }

    %w[0 1].each do |mode|
      it "only reports a saved registration on the first redirect in design mode #{mode}" do
        allow(User).to receive(:design_mode).and_return(mode)
        get root_path, params: { gclid: 'click', transaction_id: 'forged' }
        expect(tags.length).to eq(1)
        expect(tags.first['data-transaction-id']).to be_blank
        get new_user_registration_path
        expect(tags).to be_empty

        expect { register }.to change(User, :count).by(1)
        expect(response).to redirect_to(root_path)
        follow_redirect!
        expect(response.headers['Cache-Control']).to include('no-store')
        expect(tags.length).to eq(1)
        expect(tags.first['data-transaction-id']).to match(/\A[0-9a-f-]{36}\z/)
        expect(tags.first.to_s).not_to include(attributes[:email], 'forged')
        get root_path
        expect(tags).to be_empty
      end
    end

    %w[gbraid wbraid].each do |key|
      it "initializes click attribution without a conversion for a direct #{key} signup link" do
        get new_user_registration_path, params: { key => 'abc' }
        expect(tags.length).to eq(1)
        expect(tags.first['data-transaction-id']).to be_blank
      end
    end

    it 'ignores invalid registrations and forged event parameters' do
      post user_registration_path, params: { user: attributes.merge(email: '') }
      expect(tags).to be_empty
      get root_path, params: { transaction_id: 'fake' }
      expect(tags).to be_empty
    end

    it 'does not report a stale redirect' do
      register
      travel 6.minutes do
        follow_redirect!
        expect(tags).to be_empty
      end
    end

    %w[Sec-GPC DNT].each do |header|
      it "respects #{header} at landing, signup and redirect" do
        get root_path, params: { gclid: 'click' }, headers: { header => '1' }
        expect(tags).to be_empty
        register(header => '1')
        follow_redirect!
        expect(tags).to be_empty
        post user_registration_path, params: { user: attributes.merge(email: 'other@example.com') }
        follow_redirect!(headers: { header => '1' })
        expect(tags).to be_empty
        get root_path
        expect(tags).to be_empty
      end
    end
  end
end
