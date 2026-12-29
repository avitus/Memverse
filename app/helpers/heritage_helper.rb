module HeritageHelper
  def heritage_enabled?
    mode = User.design_mode
    return mode == '1' unless mode == 'members'
    return current_user.heritage? if user_signed_in?

    devise_controller? && controller_name == 'registrations' && %w[new create].include?(action_name)
  end

  def public_display_verse(verse)
    return verse if user_signed_in? || verse.translation == 'NIV'

    verse.switch_tl('NIV')
  end

  def heritage_scripture_text(text)
    safe_join(text.to_s.split(/(\bLORD\b)/).map do |part|
      part == 'LORD' ? tag.span(safe_join(['L', tag.small('ORD')]), class: 'verse-divine-name') : part
    end)
  end

  def heritage_auth_page?
    devise_controller? && %w[sessions registrations passwords confirmations].include?(controller_name) && !user_signed_in?
  end

  def heritage_auth_content(mode)
    case mode
    when 'sessions/new'
      { title: 'Sign in.' }
    when 'registrations/new'
      { title: 'Create a free account' }
    when 'passwords/new'
      {
        title: 'Forgot your password?', eyebrow: 'Account recovery',
        intro: 'Enter the email address you use for Memverse.'
      }
    when 'passwords/edit'
      {
        title: 'Choose a new password.', eyebrow: 'Account recovery',
        copy: 'Your verses and progress stay with your account.'
      }
    when 'confirmations/new'
      {
        title: 'Resend confirmation email',
        intro: 'Enter your email address to receive a new confirmation link.'
      }
    end
  end
end
