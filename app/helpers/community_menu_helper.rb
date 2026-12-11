module CommunityMenuHelper
  include Bloggity::UrlHelper

  # Bloggity serves this blog at the mounted blog root.
  MEMVERSE_BLOG_ID = 9

  def community_menu_destinations
    article = community_blog_highlight
    topic = community_forum_highlight
    [
      { label: 'Blog', href: bloggity.root_path, highlight: article && {
        label: 'New article', title: article.title, href: bloggity.blog_blog_post_path(article.blog_id, article)
      } },
      { label: 'Forum', href: thredded.root_path, highlight: topic && {
        label: 'Active topic', title: topic.title, href: thredded.messageboard_topic_path(topic.messageboard, topic)
      } },
      { label: 'Live quiz', href: main_app.live_quiz_path },
      { label: 'Leaderboards', href: main_app.leaderboard_path }
    ]
  end

  private

  def community_blog_highlight
    week = 7.days.ago..Time.current
    candidates = Bloggity::BlogPost.includes(:blog)
                                   .where(blog_id: MEMVERSE_BLOG_ID, is_complete: true, updated_at: week)
                                   .to_a
    return if candidates.empty?

    # Bloggity writes an announcement on first publication, including for old drafts.
    # Match its link to a currently published article; edits never renew the announcement.
    by_author_and_path = candidates.index_by { |post| [post.posted_by_id, blog_named_link(post)] }
    announcements = Tweet.where(importance: 2, created_at: week, user_id: candidates.map(&:posted_by_id))
                         .where("news LIKE ?", "% wrote a new blog post: %")
                         .order(created_at: :desc, id: :desc).pluck(:user_id, :news)
    announcements.each do |author_id, news|
      path = news[/ wrote a new blog post: '<a href="([^"]+)">/, 1]
      post = by_author_and_path[[author_id, path]]
      return post if post
    end

    candidates.select { |post| week.cover?(post.created_at) }.max_by { |post| [post.created_at, post.id] }
  end

  def community_forum_highlight
    Thredded::Topic.stuck.moderation_state_visible_to_all
                   .where(messageboard: current_user.thredded_can_read_messageboards,
                          last_post_at: 7.days.ago..Time.current)
                   .includes(:messageboard).order(last_post_at: :desc, id: :desc).first
  end
end
