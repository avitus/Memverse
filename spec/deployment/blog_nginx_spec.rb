require 'spec_helper'
require 'uri'

RSpec.describe 'Blog ID validation before Passenger' do
  %w[
    deployment_scripts/migration/martial-eagle/nginx-memverse.conf
    deployment_scripts/staging/nginx.conf
  ].each do |file|
    describe file do
      # nginx matches $uri after percent decoding, without the query string.
      def rejected?(target)
        path = URI::DEFAULT_PARSER.unescape(target.split('?').first)
        path.match?(guard)
      end

      let(:guard) do
        config = File.read(file)
        pattern = config[/if \(\$uri ~ "([^"]+)"\) \{\s*return 404;\s*\}/, 1]
        Regexp.new(pattern)
      end

      it 'rejects malformed IDs, including nested and encoded tag fragments' do
        %w[9&tag_name=Bible+Bee 9&amp;amp;tag_name=Bible%20Bee 9%26tag_name=x 9%2526tag 9abc 9.5 0 -1 junk].each do |id|
          expect(rejected?("/blog/blogs/#{id}/blog_posts?page=2")).to be(true), id
          expect(rejected?("/blog/blogs/#{id}")).to be(true), id
        end
      end

      it 'preserves blog pages, feeds, admin routes and legitimate filters' do
        %w[/blog /blog/main/article /blog/blogs /blog/blogs/new /blog/blogs/9.xml
           /blog/blogs/123/edit /blog/blogs/9/feed /blog/blogs/9/blog_posts/42
           /blog/blogs/9/blog_posts?tag_name=Bible%20Bee&page=2].each do |path|
          expect(rejected?(path)).to be(false), path
        end
      end
    end
  end
end
