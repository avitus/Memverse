# frozen_string_literal: true

require "delegate"

# Kaminari merges its params option with the entire request. Give it a view
# that knows only the filters used by Bloggity and the resolved blog ID.
class BlogPagination < SimpleDelegator
  attr_reader :params

  def initialize(view, blog)
    super(view)
    @blog_id = blog.id
    @params = view.params.permit(:tag_name, :category_id).to_h.compact_blank
  end

  def url_for(options)
    query = options.slice(:tag_name, :category_id, :page).compact
    # Bloggity resolves the mounted root to Memverse's default blog (9).
    return main_app.bloggity_path(query) if @blog_id == 9

    bloggity.blog_blog_posts_path(@blog_id, query)
  end
end
