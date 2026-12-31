module DailyReviewHelper
  def daily_review_config
    labels = I18n.t('daily_review', locale: :en).deep_merge(I18n.t('daily_review', default: {}))
    labels[:verse] = t('memverses.test_verse_quick.verse')
    labels[:feedback] = t('memverses.test_verse_quick.feedback')
    labels[:upcoming] = t('memverses.test_verse_quick.upcoming_verses')
    labels[:showVerse] = t('memverses.test_verse_quick.show_verse')
    labels[:hideVerse] = t('memverses.test_verse_quick.hide_verse')
    labels[:ratings] = (1..5).map { |rating| t("memverses.test_verse_quick.b#{rating}") }
    {
      labels: labels, current: @mv.as_json, prior: @prev_mv && { text: @prior_text, versenum: @prior_versenum },
      upcoming: @upcoming_verses.includes(:verse).map { |mv| { id: mv.id, ref: mv.verse.ref } },
      guess: params[:verseguess].to_s, userId: current_user.id,
      nextUrl: test_next_verse_path, rateUrl: mark_test_quick_path,
      upcomingUrl: upcoming_verses_path(format: :json), finishUrl: save_progress_report_path,
      progressUrl: progress_path, reloadUrl: test_verse_quick_path
    }
  end
end
