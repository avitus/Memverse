module UsersHelper
  DASHBOARD_CATEGORIES = {
    'Testament' => { ot: 'Old Testament', nt: 'New Testament' },
    'Genre' => { history: 'History', wisdom: 'Wisdom', prophecy: 'Prophecy', gospel: 'Gospels', epistle: 'Epistles' }
  }.freeze

  DASHBOARD_AWARDS = [
    { name: 'Sermon on the Mount', kind: 'mount', color: 'teal', special: 'Matthew 5–7',
      detail: 'Requires memorizing Matthew chapters 5, 6 and 7.' },
    { name: 'Consistency', kind: 'flame', color: 'blue', objective: 'Annual Sessions', unit: 'days',
      detail: 'Counts days with review activity in the past year.' },
    { name: 'Referrer', kind: 'people', color: 'plum', objective: 'Referrals', unit: 'points',
      detail: 'An active referral earns 1 point, an inactive referral ½ point and a referral by a referred member ¼ point.' },
    { name: 'Quiz Champion', kind: 'cup', color: 'red', special: 'Memverse quiz',
      detail: 'Requires winning the weekly Memverse quiz.' }
  ].freeze

  def dashboard_distributions(user)
    DASHBOARD_CATEGORIES.transform_values do |categories|
      categories.map { |key, label| [label, user.category_verses(key)] }
    end
  end

  def dashboard_awards(user)
    earned = user.badges.group_by(&:name)
    requirements = Badge.joins(:quests).where(name: DASHBOARD_AWARDS.pluck(:name))
                        .pluck(:name, :color, :objective, :quantity)
                        .to_h { |name, color, objective, quantity| [[name, color, objective], quantity] }
    DASHBOARD_AWARDS.map do |award|
      badge = earned[award[:name]]&.max
      tier = badge&.color
      label = if tier == 'solo'
                award[:kind] == 'cup' ? 'Champion' : 'Special award'
              else
                tier&.capitalize || 'Not yet earned'
              end
      thresholds = %w[bronze silver gold].filter_map do |color|
        quantity = requirements[[award[:name], color, award[:objective]]]
        [color.capitalize, quantity] if quantity
      end
      award.merge(tier: tier, label: label, thresholds: thresholds)
    end
  end
end
