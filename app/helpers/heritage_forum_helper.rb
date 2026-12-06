# frozen_string_literal: true

module HeritageForumHelper
  # Use the rendered template ID, including when a failed POST renders an editor
  # or a read attempt renders an error from a different controller.
  def heritage_forum_config
    page = content_for(:thredded_page_id).to_s.delete_prefix('thredded--')
    error_page = page.start_with?('error-')
    board = messageboard_or_nil unless error_page
    board = nil unless board&.persisted?
    private_page = controller_name.start_with?('private_')
    signed_in = thredded_signed_in?
    navigation = [{ label: 'Boards', url: thredded.root_path, key: 'boards' }]
    if signed_in
      navigation << { label: 'Unread', url: unread_topics_path(messageboard: board), key: 'unread',
                      count: error_page ? nil : unread_topics_count }
      if Thredded.private_messaging_enabled
        navigation << { label: 'Private topics', url: thredded.private_topics_path, key: 'private',
                        count: unread_private_topics_count }
      end
      navigation << { label: 'Preferences', url: edit_preferences_path(board), key: 'preferences' }
    end
    if thredded_moderator?
      navigation << { label: 'Moderation', url: thredded.pending_moderation_path, key: 'moderation' }
    end

    {
      page: page, privatePage: private_page, navigation: navigation,
      title: heritage_forum_title(page, board), description: heritage_forum_description(page, board),
      board: board && { name: board.name, url: thredded.messageboard_topics_path(board) },
      searchUrl: search_path(board), allSearchUrl: search_path(nil), query: @query.to_s,
      primary: heritage_forum_primary_action(page, board),
      categoryLinks: page == 'topics-index' && board ? heritage_forum_categories(board) : [],
      boardLinks: heritage_forum_board_links(board, signed_in),
      moderationLinks: thredded_moderator? ? heritage_forum_moderation_links : [],
      recentTopics: page == 'messageboards-index' ? heritage_recent_forum_topics : [],
      directory: thredded.root_path
    }
  end

  private

  def heritage_recent_forum_topics
    policy_scope(Thredded::Topic.all).joins(:messageboard)
      .merge(policy_scope(Thredded::Messageboard.all)).preload(:messageboard)
      .order_recently_posted_first.limit(3).map do |topic|
        { label: topic.title, url: thredded.messageboard_topic_path(topic.messageboard, topic) }
      end
  end

  def heritage_forum_title(page, board)
    case page
    when 'messageboards-index' then 'Community forum'
    when 'messageboard-groups--index' then @groups.first&.name || 'Messageboards'
    when 'topics-index' then @category&.name || board&.name
    when 'topic-search-results' then 'Search results'
    when 'unread-topics' then 'Unread topics'
    when 'preferences' then board ? "#{board.name} preferences" : 'Notification preferences'
    when 'topic--new-post', 'private-topic--new_post' then 'Write a reply'
    when 'pending-moderation' then 'Moderation queue'
    when 'moderation-history' then 'Moderation history'
    when 'moderation-users' then 'Forum members'
    when 'moderation-user' then @user.thredded_display_name
    when 'moderation-activity' then 'Recent activity'
    when 'error-forbidden' then 'Access denied'
    when 'error-not-found' then 'Page not found'
    else
      CGI.unescapeHTML(content_for(:thredded_page_title).to_s)
    end
  end

  def heritage_forum_description(page, board)
    case page
    when 'messageboards-index' then 'Talk Scripture memory, share a practice routine, or ask the community for help.'
    when 'topics-index' then board&.description
    when 'private-topics-index', 'private-topic-show', 'new-private-topic'
      'Only the participants can read these conversations.'
    when 'preferences' then 'Choose which topics to follow and when to receive email.'
    when 'pending-moderation' then 'Review posts awaiting a moderation decision.'
    end
  end

  def heritage_forum_primary_action(page, board)
    if page == 'topics-index' && board && policy(Thredded::Topic.new(messageboard: board)).create?
      { label: 'New topic', url: thredded.new_messageboard_topic_path(board) }
    elsif page == 'private-topics-index' && policy(Thredded::PrivateTopic.new).create?
      { label: 'New private topic', url: thredded.new_private_topic_path }
    end
  end

  def heritage_forum_categories(board)
    board.categories.order(:name).map do |category|
      { label: category.name, url: thredded.categories_messageboard_topics_path(board, category),
        current: category == @category }
    end
  end

  def heritage_forum_board_links(board, signed_in)
    if board
      links = [{ label: 'All topics', url: thredded.messageboard_topics_path(board) }]
      links << { label: 'Unread topics', url: unread_topics_path(messageboard: board) } if signed_in
      links << { label: 'Board preferences', url: edit_preferences_path(board) } if signed_in
      links << { label: 'Edit board', url: thredded.edit_messageboard_path(board) } if policy(board).update?
      links
    else
      links = []
      links << { label: 'New board', url: thredded.new_messageboard_path } if policy(Thredded::Messageboard.new).create?
      links << { label: 'New board group', url: thredded.new_messageboard_group_path } if policy(Thredded::MessageboardGroup.new).create?
      links
    end
  end

  def heritage_forum_moderation_links
    [
      { label: 'Queue', url: thredded.pending_moderation_path, page: 'pending-moderation' },
      { label: 'History', url: thredded.moderation_history_path, page: 'moderation-history' },
      { label: 'Members', url: thredded.users_moderation_path, page: 'moderation-users' },
      { label: 'Activity', url: thredded.moderation_activity_path, page: 'moderation-activity' }
    ]
  end
end
