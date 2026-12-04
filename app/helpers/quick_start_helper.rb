module QuickStartHelper
  def quick_start_config
    {
      labels: I18n.t('quick_start_page', locale: :en).deep_merge(I18n.t('quick_start_page', default: {})),
      translations: Translation.select_options,
      translation: current_user.translation.presence || 'NIV',
      minutes: current_user.time_allocation,
      owned: current_user.memverses.joins(:verse).pluck('verses.book_index', 'verses.chapter', 'verses.versenum').map { |key| key.join(':') },
      translationUrl: '/set_translation/', timeUrl: '/set_time_alloc/',
      practiceUrl: test_verse_quick_path, collectionUrl: manage_verses_path,
      books: BIBLEBOOKS[:en].values.map { |book| book == 'Psalms' ? 'Psalm' : book }
    }
  end
end
