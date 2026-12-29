module ProgressPageHelper
  def progress_page_config
    count = current_user.memverses.count
    state = count.zero? ? 'empty' : (current_user.finished_a_mem_session? ? 'ready' : 'waiting')
    {
      labels: I18n.t('progress_page', locale: :en).deep_merge(I18n.t('progress_page', default: {})),
      state: state,
      stats: state == 'ready' ? {
        memorized: current_user.memorized, total: count,
        sessions: current_user.completed_sessions(:year), minutes: current_user.work_load
      } : nil,
      yearStart: Date.current.prev_year.iso8601,
      memoryUrl: load_progress_path(format: :json),
      consistencyUrl: load_consistency_progress_path(format: :json),
      practiceUrl: (test_verse_quick_path if count.positive? && current_user.due_verses.positive?),
      addUrl: add_verse_path, referenceUrl: test_ref_path
    }
  end
end
