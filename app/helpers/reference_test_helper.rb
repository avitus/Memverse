module ReferenceTestHelper
  def reference_test_config
    {
      labels: I18n.t('reference_test', locale: :en).deep_merge(I18n.t('reference_test', default: {})),
      allRefs: current_user.all_refs, grade: current_user.ref_grade.to_i, csrf: form_authenticity_token,
      books: BIBLEBOOKS[:en].values.map { |book| book == 'Psalms' ? 'Psalm' : book },
      nextUrl: test_next_ref_path(format: :json), scoreUrl: '/score_ref', gradeUrl: '/save_ref_grade',
      reloadUrl: test_ref_path, addUrl: add_verse_path, progressUrl: progress_path
    }
  end
end
