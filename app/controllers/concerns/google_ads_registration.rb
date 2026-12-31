# frozen_string_literal: true

module GoogleAdsRegistration
  private

  def google_ads_allowed?
    Rails.env.production? && request.format.html? &&
      request.headers['Sec-GPC'] != '1' && request.headers['DNT'] != '1'
  end

  # Only a saved web registration can issue a transaction ID. Devise redirects
  # unconfirmed members to the public homepage before email confirmation.
  def remember_google_ads_registration
    return unless google_ads_allowed?

    session[:google_ads_registration] = {
      'id' => SecureRandom.uuid, 'expires_at' => 5.minutes.from_now.to_i
    }
  end

  def prepare_google_ads_registration
    marker = session.delete(:google_ads_registration)
    return unless google_ads_allowed? && request.get?
    return prepare_google_ads_landing unless marker
    return if marker['expires_at'] <= Time.current.to_i

    response.headers['Cache-Control'] = 'private, no-store'
    @google_ads_transaction_id = marker['id']
    @load_google_ads = true
  end

  # Let the Google tag retain click attribution across the signup form.
  def prepare_google_ads_landing
    return unless google_ads_allowed? && request.get?

    @load_google_ads = %w[gclid gbraid wbraid].any? do |key|
      value = request.query_parameters[key]
      value.is_a?(String) && value.present?
    end
  end
end
