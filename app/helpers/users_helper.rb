module UsersHelper
  DASHBOARD_CATEGORIES = {
    'Testament' => { ot: 'Old Testament', nt: 'New Testament' },
    'Genre' => { history: 'History', wisdom: 'Wisdom', prophecy: 'Prophecy', gospel: 'Gospels', epistle: 'Epistles' }
  }.freeze

  DASHBOARD_AWARDS = [
    { name: 'Sermon on the Mount', kind: 'mount', color: 'teal', special: 'Matthew 5–7',
      line: 'The words of Jesus, held close.', detail: 'An award for memorizing Matthew 5–7.' },
    { name: 'Consistency', kind: 'flame', color: 'blue',
      line: 'Faithfulness, one day at a time.', detail: 'Celebrating a steady habit of completing memorization sessions.' },
    { name: 'Referrer', kind: 'people', color: 'plum',
      line: 'A love of Scripture, shared.', detail: 'Celebrating the people you have helped bring into the Memverse community.' },
    { name: 'Quiz Champion', kind: 'cup', color: 'red', special: 'Memverse quiz',
      line: 'Knowledge worth celebrating.', detail: 'An award for winning the weekly Memverse quiz.' }
  ].freeze

  def dashboard_distributions(user)
    DASHBOARD_CATEGORIES.transform_values do |categories|
      categories.map { |key, label| [label, user.category_verses(key)] }
    end
  end

  def dashboard_awards(user)
    earned = user.badges.group_by(&:name)
    DASHBOARD_AWARDS.map do |award|
      badge = earned[award[:name]]&.max
      tier = badge&.color
      label = if tier == 'solo'
                award[:kind] == 'cup' ? 'Champion' : 'Special award'
              else
                tier&.capitalize || 'Not yet earned'
              end
      award.merge(tier: tier, label: label)
    end
  end
end
