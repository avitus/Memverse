module ChapterReviewHelper
  def chapter_review_config
    labels = I18n.t('chapter_review', locale: :en).deep_merge(I18n.t('chapter_review', default: {}))
    labels[:showVerse] = t('memverses.test_verse_quick.show_verse')
    labels[:hideVerse] = t('memverses.test_verse_quick.hide_verse')
    labels[:ratings] = (1..5).map { |rating| t("memverses.test_verse_quick.b#{rating}") }
    {
      labels: labels, reference: @bk_ch,
      verses: @chapter&.map { |mv| { id: mv.id, number: mv.verse.versenum, text: mv.verse.text, translation: mv.verse.translation } },
      chapters: @chapter ? [] : current_user.complete_chapters.map { |status, reference|
        { reference: reference, status: labels.fetch(status.downcase.to_sym), url: test_chapter_path(book_chapter: reference) }
      }.uniq,
      guess: params[:verseguess].to_s, rateUrl: mark_test_quick_path,
      reloadUrl: test_chapter_path(book_chapter: @bk_ch), chaptersUrl: pre_chapter_path,
      addUrl: add_verse_path, progressUrl: progress_path
    }
  end
end
