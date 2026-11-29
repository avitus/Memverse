module HomeDashboardHelper
  def home_dashboard_config
    {
      title: dashboard_translation('title'),
      heading: dashboard_translation('heading'),
      completeLabel: dashboard_translation('complete'),
      cards: [
        dashboard_review_card('verse', @due_today, passage_review_path, @due_today.positive?),
        dashboard_review_card('reference', @due_refs, test_ref_path, @due_today.zero? && @due_refs.positive?)
      ],
      streak: {
        label: dashboard_translation('streak'), value: number_with_delimiter(@review_streak),
        unit: dashboard_translation('days', count: @review_streak)
      },
      collection: {
        label: dashboard_translation('memorized'), memorized: @memorized, total: @collection_size,
        value: number_with_delimiter(@memorized),
        remainingText: dashboard_translation('collection_total', total: number_with_delimiter(@collection_size))
      }
    }
  end

  def dashboard_review_card(kind, count, path, primary)
    displayed_count = number_with_delimiter(count)
    {
      kind: kind, count: count, value: displayed_count, path: path, primary: primary,
      dueLabel: dashboard_translation("#{kind}.due", count: count),
      actionLabel: dashboard_translation("#{kind}.action", count: count),
      accessibleLabel: dashboard_translation("#{kind}.accessible", count: count, displayed_count: displayed_count)
    }
  end

  def dashboard_translation(key, **options)
    key = "home_dashboard.#{key}"
    I18n.t(key, **options, default: I18n.t(key, **options, locale: :en))
  end
end
