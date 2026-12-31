# frozen_string_literal: true

# Short-lived outbox. No account identifier or profile fields are needed.
class RegistrationConversion < ApplicationRecord
  def self.pixel_id
    'XHBfVmWiB1vedwBQkkJSVC'
  end

  def self.enabled?
    Rails.env.production? && ENV['OPENAI_AD_CONVERSION'].present?
  end

  def self.record!(oppref)
    create!(event_id: SecureRandom.uuid, pixel_id: pixel_id, oppref: oppref, next_attempt_at: Time.current)
  end

  def payload
    {
      id: event_id,
      type: 'registration_completed',
      timestamp_ms: (created_at.to_r * 1000).to_i,
      action_source: 'web',
      source_url: "#{DOMAIN_NAME}/users/sign_up",
      oppref: oppref,
      opt_out: true,
      data: { type: 'customer_action' }
    }.compact
  end
end
