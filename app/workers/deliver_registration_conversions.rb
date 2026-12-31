# frozen_string_literal: true

require 'net/http'

class DeliverRegistrationConversions
  include Sidekiq::Worker

  sidekiq_options queue: :default, retry: false

  def perform
    return unless RegistrationConversion.enabled?

    RegistrationConversion.where(created_at: ..7.days.ago).delete_all
    due = RegistrationConversion.where(pixel_id: RegistrationConversion.pixel_id, next_attempt_at: ..Time.current)
    due.order(:next_attempt_at).limit(25).each do |event|
      # Claim before I/O. A crash or a timeout leaves the original ID and timestamp for retry.
      delay = ((Time.current - event.created_at) / 2).clamp(60, 3600)
      next unless due.where(id: event.id).update_all(next_attempt_at: delay.seconds.from_now) == 1

      deliver(event)
    end
  end

  private

  def deliver(event)
    uri = URI('https://bzr.openai.com/v1/events')
    uri.query = URI.encode_www_form(pid: event.pixel_id)
    request = Net::HTTP::Post.new(uri)
    request['Authorization'] = "Bearer #{ENV.fetch('OPENAI_AD_CONVERSION')}"
    request.content_type = 'application/json'
    request.body = { validate_only: false, events: [event.payload] }.to_json
    response = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 3, read_timeout: 3, write_timeout: 3) do |http|
      http.request(request)
    end
    if response.is_a?(Net::HTTPSuccess)
      event.delete
    else
      Rails.logger.warn("[ads] Registration delivery rejected (HTTP #{response.code})")
    end
  rescue Timeout::Error, IOError, SocketError, SystemCallError, OpenSSL::SSL::SSLError, Net::HTTPBadResponse => e
    Rails.logger.warn("[ads] Registration delivery unavailable (#{e.class})")
  end
end
