require 'fileutils'
require 'open3'
require 'tmpdir'
require 'yaml'

RSpec.describe 'CircleCI Rails asset cache' do
  let(:config_dir) { File.expand_path('../../.circleci', __dir__) }
  let(:checksum_command) do
    config = YAML.load_file(File.join(config_dir, 'config.yml'))
    steps = config.fetch('commands').fetch('rails-setup').fetch('steps')
    steps.grep(Hash).find { |step| step.dig('run', 'name') == 'Generate asset checksum' }.dig('run', 'command')
  end

  def checksum(dir)
    output, status = Open3.capture2e('bash', '-eo', 'pipefail', '-c', checksum_command, chdir: dir)
    expect(status).to be_success, output
    File.read(File.join(dir, 'asset_checksum.txt'))
  end

  it 'invalidates a cached build when only the committed React bundle changes' do
    Dir.mktmpdir do |dir|
      %w[app/assets lib/assets vendor/assets/javascripts config/initializers].each do |path|
        FileUtils.mkdir_p(File.join(dir, path))
      end
      FileUtils.touch(File.join(dir, 'config/initializers/assets.rb'))
      FileUtils.touch(File.join(dir, 'Gemfile.lock'))
      bundle = File.join(dir, 'vendor/assets/javascripts/heritage_passage_review.js')
      File.write(bundle, 'version = 1')
      original = checksum(dir)
      expect(checksum(dir)).to eq(original)

      File.write(bundle, 'version = 2')
      expect(checksum(dir)).not_to eq(original)
    end
  end

  it 'runs both Rails suites for changes to browser assets' do
    suites = YAML.load_stream(File.read(File.join(config_dir, 'test-suites.yml')))
    %w[rspec cucumber].each do |name|
      suite = suites.find { |entry| entry.fetch('name') == name }
      expect(suite.dig('options', 'full-test-run-paths')).to include('app/assets/**', 'lib/assets/**', 'vendor/assets/**')
    end
  end
end
