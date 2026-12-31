module ProfileHelper
  def profile_settings_config(design: 'modern')
    {
      saved: ProfileSettings.new(current_user).values(design: design),
      edits: @edits || {},
      error: @settings_error,
      unconfirmedEmail: current_user.unconfirmed_email,
      canSwitch: User.design_mode == 'members',
      choices: ProfileSettings::CHOICES,
      flags: ProfileSettings::FLAGS,
      translations: Translation.select_options(except: %i[SMPB SMPC]),
      authenticityToken: form_authenticity_token,
      profileUrl: update_profile_path,
      updateUrl: url_for(controller: 'profile', action: 'update', id: current_user.id, only_path: true),
      dashboardUrl: user_path(current_user),
      loginSettingsUrl: edit_user_registration_path,
      deleteUrl: registration_path(current_user),
      churchUrl: church_path, groupUrl: mygroup_path,
      suggestions: {
        country: profile_country_autocomplete_path,
        american_state: profile_state_autocomplete_path,
        church: profile_church_autocomplete_path,
        group: profile_group_autocomplete_path
      },
      labels: I18n.t('profile.update_profile', locale: :en).merge(I18n.t('profile.update_profile', default: {})),
      help: I18n.t('heritage_settings', locale: :en).merge(I18n.t('heritage_settings', default: {}))
    }
  end
end
