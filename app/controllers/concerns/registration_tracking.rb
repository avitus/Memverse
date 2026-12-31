# frozen_string_literal: true

module RegistrationTracking
  private

  def measure_registration?
    RegistrationConversion.enabled? && request.headers['Sec-GPC'] != '1' && request.headers['DNT'] != '1'
  end

  def remember_ad_click
    return unless measure_registration?

    click = request.query_parameters['oppref']
    return unless click.is_a?(String) && click.present? && click.ascii_only? && click.bytesize <= 2048

    cookies.encrypted[:registration_click] = {
      value: click, httponly: true, secure: request.ssl?, same_site: :lax, expires: 30.days.from_now
    }
  rescue ActionDispatch::Cookies::CookieOverflow
    Rails.logger.warn('[ads] Click reference too large')
  end

  def record_registration_conversion
    click = cookies.encrypted[:registration_click]
    cookies.delete(:registration_click) if click
    return unless measure_registration? && request.format.html?

    event = RegistrationConversion.record!(click)
    # Hand off only the public pixel and deduplication ID via Rails' encrypted session.
    session[:registration_pixel] = {
      'pixel_id' => event.pixel_id, 'event_id' => event.event_id, 'expires_at' => 5.minutes.from_now.to_i
    }
    click
  rescue ActiveRecord::ActiveRecordError => e
    Rails.logger.warn("[ads] Registration could not be queued (#{e.class})")
    nil
  end

  def prepare_registration_pixel
    marker = session.delete(:registration_pixel)
    return remember_ad_click unless marker
    return unless measure_registration? && marker['pixel_id'] == RegistrationConversion.pixel_id
    return unless marker['expires_at'] > Time.current.to_i && (request.query_parameters.keys - ['oppref']).empty?

    response.headers['Cache-Control'] = 'private, no-store'
    @registration_pixel = marker
  end
end
