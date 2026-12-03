require 'open3'
require 'tmpdir'

RSpec.describe 'Production Capistrano releases' do
  around do |example|
    Dir.mktmpdir do |dir|
      @fence = File.join(dir, 'sidekiq-fenced')
      example.run
    end
  end

  def rehearse(task = 'deploy', failure: nil, fenced: false, missing_unit_fence: false)
    env = { 'TEST_FENCE' => @fence, 'FAIL_COMMAND' => failure, 'SKIP_SIDEKIQ_START' => fenced ? '1' : nil }
    env['MISSING_UNIT_FENCE'] = '1' if missing_unit_fence
    output, status = Open3.capture2e(env, 'bundle', 'exec', 'cap', '--dry-run',
                                     '-f', 'spec/deployment/fixtures/Capfile', 'production', task)
    expect(status.success?).to eq(failure.nil? && !missing_unit_fence), output
    expect(output).to include('Simulated release failure') if failure
    output
  end

  let(:stop) { 'sudo systemctl stop sidekiq-scheduler' }
  let(:workers_stop) { "sudo systemctl stop 'sidekiq-workers@*'" }
  let(:start) { 'sudo systemctl start sidekiq-scheduler' }
  let(:publish) { 'mv /home/avitus/memverse.com/releases/current' }

  it 'reuses installed gems and compiles once before stopping jobs for migrations' do
    output = rehearse
    expect(output).to include('dependencies are satisfied', "assets:clean[2]", 'assets_manifest_backup')
    expect(output).not_to match(%r{rm -rf [^\n]*shared/bundle|assets:clobber})
    expect(output.scan(/bundle exec (?:rake|rails) assets:precompile/).size).to eq(1)
    expect(output.scan(stop).size).to eq(1)
    expect(output).to match(/rake assets:precompile.*#{stop}.*#{Regexp.escape(workers_stop)}.*rake db:migrate.*#{publish}.*#{start}/m)
  end

  it 'restores the previous manifest and switches releases with the workers stopped on rollback' do
    output = rehearse('deploy:rollback')
    expect(output).to match(/#{stop}.*cp [^\n]*assets_manifest_backup.*#{publish}.*#{start}/m)
    expect(output).not_to match(/rake db:migrate|rake assets:precompile/)
  end

  it 'leaves the live workers running when asset compilation fails' do
    expect(rehearse(failure: 'assets:precompile')).not_to include(stop, publish)
  end

  it 'aborts before changing the schema when stopping a worker fails' do
    output = rehearse(failure: "systemctl stop 'sidekiq-workers@*'")
    expect(output).to include(stop)
    expect(output).not_to include('rake db:migrate', publish, start)
  end

  it 'leaves jobs stopped when a migration fails' do
    output = rehearse(failure: 'rake db:migrate')
    expect(output).to include(stop)
    expect(output).not_to include(publish, start)
  end

  it 'preserves the live manifest and release if a worker fails to stop during rollback' do
    output = rehearse('deploy:rollback', failure: "systemctl stop 'sidekiq-workers@*'")
    expect(output).to include(stop)
    expect(output).not_to match(/cp [^\n]*assets_manifest_backup/)
    expect(output).not_to include(publish, start)
  end

  it 'leaves jobs stopped when rollback cannot publish the previous release' do
    output = rehearse('deploy:rollback', failure: 'mv /home/avitus/memverse.com/releases/current')
    expect(output).to include(stop)
    expect(output).not_to include(start)
  end

  it 'honors a first hold requested during rollback, including after a partial stop' do
    output = rehearse('deploy:rollback', fenced: true, failure: "systemctl stop 'sidekiq-workers@*'")
    expect(output).to include(stop)
    expect(output).not_to include(publish, start)
    expect(File.exist?(@fence)).to be(true)

    retry_output = rehearse('deploy:rollback')
    expect(retry_output).to include(stop, workers_stop, publish)
    expect(retry_output).not_to include(start)
  end

  it 'creates the hold and skips startup on a successful first fenced rollback' do
    output = rehearse('deploy:rollback', fenced: true)
    expect(output).to include(publish)
    expect(File.exist?(@fence)).to be(true)
    expect(output).not_to include(start)
  end

  it 'stops a fenced host and refuses handover if systemd has not loaded the guard' do
    output = rehearse(fenced: true, missing_unit_fence: true)
    expect(output).to include(stop, 'lacks the Sidekiq fence')
    expect(output).not_to include(publish, start)
  end

  it 'ships the boot and restart guard in both systemd units' do
    %w[sidekiq-scheduler.service sidekiq-workers@.service].each do |unit|
      unit_section = File.read("deployment_scripts/#{unit}").split('[Service]').first
      expect(unit_section.lines.map(&:chomp)).to include('ConditionPathExists=!/home/avitus/memverse.com/shared/sidekiq-fenced')
    end
  end

  it 'stops fenced hosts before preparation and never starts jobs on them' do
    output = rehearse(fenced: true)
    expect(output).to match(/#{stop}.*bundler:install.*#{publish}/m)
    expect(output).not_to include(start)
    expect(rehearse).not_to include(start)
    expect(rehearse('deploy:rollback')).not_to include(start)
    File.delete(@fence)
    expect(rehearse('deploy:rollback')).to include(start)
  end
end
