# frozen_string_literal: true

require 'rails_helper'

RSpec.describe DeliverRegistrationConversions do
  let(:http) { instance_double(Net::HTTP) }
  let!(:event) { RegistrationConversion.record!('opaque') }

  before do
    allow(RegistrationConversion).to receive(:enabled?).and_return(true)
    allow(ENV).to receive(:fetch).and_call_original
    allow(ENV).to receive(:fetch).with('OPENAI_AD_CONVERSION').and_return('dummy')
    allow(Net::HTTP).to receive(:start).with('bzr.openai.com', 443, hash_including(use_ssl: true)).and_yield(http)
  end

  it 'sends the original event without account data and removes accepted events' do
    expect(http).to receive(:request).once do |request|
      expect(request.path).to eq("/v1/events?pid=#{RegistrationConversion.pixel_id}")
      expect(request['Authorization']).to eq('Bearer dummy')
      expect(JSON.parse(request.body)).to eq(
        'validate_only' => false, 'events' => [{
          'type' => 'registration_completed', 'id' => event.event_id, 'oppref' => 'opaque',
          'timestamp_ms' => (event.created_at.to_r * 1000).to_i,
          'source_url' => "#{DOMAIN_NAME}/users/sign_up", 'action_source' => 'web',
          'opt_out' => true, 'data' => { 'type' => 'customer_action' }
        }]
      )
      Net::HTTPOK.new('1.1', '200', 'OK')
    end
    2.times { subject.perform }
    expect(RegistrationConversion.count).to eq(0)
  end

  it 'backs off on timeouts and non-success responses without changing attribution' do
    original = event.payload
    expect(http).to receive(:request).and_raise(Net::ReadTimeout)
    subject.perform
    expect(event.reload.next_attempt_at).to be > Time.current
    subject.perform
    travel 2.minutes do
      expect(http).to receive(:request).and_return(Net::HTTPTooManyRequests.new('1.1', '429', 'Limited'))
      subject.perform
      expect(event.reload.payload).to eq(original)
      expect(event.next_attempt_at).to be > Time.current
    end
  end

  it 'never delivers expired or wrong-source registrations' do
    event.update!(created_at: 8.days.ago)
    other = RegistrationConversion.record!(nil)
    expect(other.payload).not_to have_key(:oppref)
    other.update!(pixel_id: 'other')
    expect(Net::HTTP).not_to receive(:start)
    subject.perform
    expect(RegistrationConversion.sole).to eq(other)
  end
end
