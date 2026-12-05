module PassageReviewHelper
  def passage_review_config
    {
      labels: I18n.t('passage_review', locale: :en).deep_merge(I18n.t('passage_review', default: {})),
      csrf: form_authenticity_token,
      dueUrl: due_passages_path(format: :json),
      progressUrl: progress_path,
      saveProgressUrl: save_progress_report_path(user_id: current_user.id),
      reloadUrl: passage_review_path,
      individualUrl: test_verse_quick_path, referenceUrl: test_ref_path
    }
  end
end
