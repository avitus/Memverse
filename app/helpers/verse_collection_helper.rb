module VerseCollectionHelper
  def saved_verse_translations
    current_user.memverses.joins(:verse)
                .pluck('verses.book_index', 'verses.chapter', 'verses.versenum', 'verses.translation')
                .map { |book, chapter, verse, code| [[book, chapter, verse].join(':'), code] }
  end

  def verse_collection_config(memverses)
    labels = I18n.t('verse_collection', locale: :en).deep_merge(I18n.t('verse_collection', default: {}))
    labels[:title] = t('page_titles.my_memory_verses')
    labels[:actions] = I18n.t('memverses.manage_verses')
    {
      labels: labels,
      addUrl: add_verse_path,
      actionUrl: '/handle_verse_action',
      deleteUrl: '/delete_memverses',
      csrf: form_authenticity_token,
      verses: memverses.map do |mv|
        {
          id: mv.id, reference: mv.verse.ref_long, url: memory_verse_path(mv),
          canonical: [mv.verse.book_index, mv.verse.chapter, mv.verse.versenum].join('.'),
          translation: mv.verse.translation, efactor: number_with_precision(mv.efactor, precision: 1),
          status: mv.status, statusUrl: toggle_mv_status_path(mv, format: :json),
          lastTested: mv.last_tested, nextTest: mv.next_test, interval: mv.test_interval,
          attempts: mv.attempts, refInterval: mv.ref_interval, nextRefTest: mv.next_ref_test,
          tags: mv.tags.map(&:name).join(', '), verified: mv.verified?, locked: mv.locked?,
          errorFlag: mv.verse.error_flag, flagUrl: toggle_error_flag_path(mv.verse, format: :json),
          editUrl: edit_verse_path(mv.verse)
        }
      end
    }
  end
end
