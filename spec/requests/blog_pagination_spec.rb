require 'rails_helper'

RSpec.describe 'Blog pagination', type: :request do
  let(:blog) { Bloggity::Blog.create!(id: 9, title: 'Memverse Blog', url_identifier: 'main') }
  let(:author) { FactoryBot.create(:user, admin: true) }
  let(:category) { Bloggity::BlogCategory.create!(name: 'News', blog: blog) }

  before do
    allow(Bloggity::BlogPost).to receive(:default_per_page).and_return(1)
    3.times do |number|
      Bloggity::BlogPost.create!(blog: blog, posted_by: author, title: "News #{number}",
                                 body: 'News.', category: category, tag_string: 'Bible & Bee', is_complete: true)
    end
  end

  def pagination_links
    expect(response).to have_http_status(:ok)
    links = Nokogiri::HTML(response.body).css('.paginate_container a').map { |a| URI.parse(a['href']) }
    expect(links).not_to be_empty
    links
  end

  it 'keeps only the selected filters on every link, including first and last' do
    filters = { 'tag_name' => 'Bible & Bee', 'category_id' => category.id.to_s }
    get '/blog/blogs/9/blog_posts', params: filters.merge('page' => '2', 'amp;page' => '99', 'utm_source' => 'bot')

    links = pagination_links
    expect(links.map(&:path).uniq).to eq(['/blog'])
    queries = links.map { |link| Rack::Utils.parse_query(link.query) }.uniq
    expect(queries).to contain_exactly(filters, filters.merge('page' => '3'))
  end

  it 'does not carry request parameters into unfiltered archive links' do
    get '/blog/main', params: { product_count: '30', secao: 'agenda' }
    expect(pagination_links.map(&:to_s).uniq).to contain_exactly('/blog?page=2', '/blog?page=3')
  end

  it 'also cleans the Heritage archive links' do
    previous = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    get '/blog/blogs/9/blog_posts', params: { utm_source: 'bot' }
    expect(response.body).to include('heritage-page-heading')
    expect(pagination_links.map(&:to_s).uniq).to contain_exactly('/blog?page=2', '/blog?page=3')
  ensure
    ENV['MEMVERSE_HERITAGE'] = previous
  end

  context 'with a different blog' do
    let(:blog) { Bloggity::Blog.create!(id: 81, title: 'Other blog', url_identifier: 'other') }

    it 'uses the resolved blog ID instead of switching blogs' do
      get '/blog/other', params: { junk: 'ignore' }
      expect(pagination_links.map(&:path).uniq).to eq(['/blog/blogs/81/blog_posts'])
    end
  end
end
