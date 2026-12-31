# Profile forms submit only the values that changed. In particular, changing
# the site design alone must not save the user or change their practice settings.
class ProfileSettings
  CHOICES = {
    gender: %w[Male Female],
    language: ['Afrikaans', 'Bahasa Indonesia', 'Chinese', 'Dutch', 'English', 'French', 'Korean', 'Spanish', 'Swedish'],
    time_allocation: %w[3 5 7 10 15 20 30 45 60],
    reminder_freq: %w[Daily Weekly Monthly Quarterly Annually Never],
    max_interval: %w[31 91 183 273 366],
    mnemonic_use: %w[Always Learning Never]
  }.freeze
  FLAGS = %i[auto_work_load sync_subsections all_refs show_echo show_email newsletters].freeze
  FIELDS = (CHOICES.keys + FLAGS + %i[name email translation]).freeze
  PERMITTED = (FIELDS + %i[country american_state church group design]).freeze

  def initialize(user)
    @user = user
  end

  def values(design: 'modern')
    fields = @user.slice(*FIELDS).symbolize_keys
    fields[:reminder_freq] = fields[:reminder_freq].to_s.capitalize
    fields.merge(country: @user.country&.printable_name, american_state: @user.american_state&.name,
                 church: @user.church&.name, group: @user.group&.name, design: design)
  end

  def save!(changes)
    @user.with_lock do
      validate!(changes)
      if changes.except(:design).any?
        @user.assign_attributes(changes.slice(*FIELDS))
        assign_affiliations(changes)
        @user.save!
      end
      @user.choose_design!('classic') if changes[:design] == 'classic'
    end
  end

  private

  def validate!(changes)
    CHOICES.each do |field, allowed|
      @user.errors.add(field, :inclusion) if changes.key?(field) && !allowed.include?(changes[field])
    end
    FLAGS.each do |field|
      @user.errors.add(field, :inclusion) if changes.key?(field) && !%w[true false 0 1].include?(changes[field].to_s)
    end
    %i[church group].each do |field|
      @user.errors.add(field, :too_long, count: 255) if changes[field].to_s.length > 255
    end
    if changes.key?(:translation) && !Translation.exclude(%i[SMPB SMPC]).keys.map(&:to_s).include?(changes[:translation])
      @user.errors.add(:translation, :inclusion)
    end
    if changes.key?(:design) && (User.design_mode != 'members' || changes[:design] != 'classic')
      @user.errors.add(:base, 'That site design is unavailable.')
    end
    @user.errors.add(:name, :blank) if changes.key?(:name) && changes[:name].blank?
    raise ActiveRecord::RecordInvalid.new(@user) if @user.errors.any?
  end

  def assign_affiliations(changes)
    if changes.key?(:country)
      @user.country = changes[:country].present? ? Country.find_by(printable_name: changes[:country]) : nil
      @user.errors.add(:country, :invalid) if changes[:country].present? && !@user.country
      @user.american_state = nil unless @user.country&.printable_name == 'United States'
    end
    if changes.key?(:american_state) && @user.country&.printable_name == 'United States'
      @user.american_state = changes[:american_state].present? ? AmericanState.find_by(name: changes[:american_state]) : nil
      @user.errors.add(:american_state, :invalid) if changes[:american_state].present? && !@user.american_state
    end
    raise ActiveRecord::RecordInvalid.new(@user) if @user.errors.any?

    if changes.key?(:church)
      @user.church = changes[:church].present? ? Church.find_or_create_by!(name: changes[:church].strip) : nil
    end
    if changes.key?(:group)
      @user.group = if changes[:group].present?
                      Group.find_or_create_by!(name: changes[:group].strip) { |group| group.leader_id = @user.id }
                    end
    end
  end
end
