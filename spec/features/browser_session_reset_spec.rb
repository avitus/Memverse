require 'rails_helper'

# Browser tests are only independent if Capybara empties the browser between them. Capybara 3.40.0
# cannot do that on Chrome 158+ without spec/support/capybara_chrome_reset.rb, and rescuing its error
# instead would leave the cookies and storage of one test in the next. These examples fail in both cases.
RSpec.describe 'Browser session reset' do
  # A static file: any page of the app's origin can hold cookies and storage, and this one needs no data
  let(:probe_page) { '/robots.txt' }
  let(:clean_state) { { 'cookie' => '', 'local' => nil, 'session' => nil } }
  let(:used_state) { { 'cookie' => 'reset_probe=left-behind', 'local' => 'left-behind', 'session' => 'left-behind' } }

  # What the fallback for Chrome 158+ clears on any Chrome. Session storage is left out: a Chrome
  # before 158 only empties it through the wildcard command, which the examples that simulate
  # Chrome 158+ take away, while Chrome 158+ empties it along with the local storage. The examples
  # that reset between examples check it on the Chrome that is really running.
  let(:clean_cookie_and_local_storage) { clean_state.slice('cookie', 'local') }

  def leave_state_behind
    visit probe_page
    page.execute_script(<<~JS)
      document.cookie = 'reset_probe=left-behind; path=/';
      localStorage.setItem('reset_probe', 'left-behind');
      sessionStorage.setItem('reset_probe', 'left-behind');
    JS
  end

  def browser_state
    visit probe_page
    page.evaluate_script(<<~JS)
      ({ cookie: document.cookie,
         local: localStorage.getItem('reset_probe'),
         session: sessionStorage.getItem('reset_probe') })
    JS
  end

  # The CDP commands a block sends. +wildcard_origin+ decides what Chrome answers to
  # Storage.clearDataForOrigin(origin: '*'): accepted before Chrome 158, an error since.
  # +fail_once+ names a command that fails the first time it is sent for a real origin.
  def cdp_commands_with(wildcard_origin:, fail_once: nil)
    commands = []
    failures = Array(fail_once)
    allow(page.driver).to receive(:execute_cdp).and_wrap_original do |original, command, params = {}|
      commands << [command, params]
      if params[:origin] == '*'
        raise Selenium::WebDriver::Error::InvalidArgumentError, '* is not a valid URL' if wildcard_origin == :rejected

        next {}
      end
      raise Selenium::WebDriver::Error::UnknownError, 'simulated failure' if failures.delete(command)

      original.call(command, params)
    end
    yield
    commands
  ensure
    # The reset after the example has to reach the real browser again
    allow(page.driver).to receive(:execute_cdp).and_call_original
  end

  # Makes the next reset meet an alert as it leaves the page, the way a beforeunload prompt does.
  # Capybara answers by accepting the alert and trying again, by then on about:blank.
  def interrupt_next_reset_with_unload_alert
    interrupted = false
    allow(page.driver).to receive(:accept_unhandled_reset_alert)
    allow(page.driver).to receive(:wait_for_empty_page).and_wrap_original do |original, timer|
      unless interrupted
        interrupted = true
        raise Selenium::WebDriver::Error::UnexpectedAlertOpenError, 'simulated unload alert'
      end

      original.call(timer)
    end
  end

  shared_examples 'a browser emptied between examples' do
    it 'lets an example leave a cookie and storage behind' do
      leave_state_behind

      expect(browser_state).to eq(used_state)
    end

    it 'starts the next example without the cookie and storage of the one before' do
      expect(page.driver.browser.manage.all_cookies).to be_empty
      expect(browser_state).to eq(clean_state)
    end
  end

  # Driver of the JavaScript feature specs, and the one Cucumber registers under the same name
  describe 'with the feature spec driver', type: :feature, js: true, order: :defined do
    it_behaves_like 'a browser emptied between examples'

    it 'keeps to the one wildcard command on a Chrome that accepts it (before Chrome 158)' do
      leave_state_behind

      commands = cdp_commands_with(wildcard_origin: :accepted) { page.reset! }

      expect(commands).to eq([['Storage.clearDataForOrigin', { origin: '*', storageTypes: 'cookies,local_storage' }]])

      # The simulated answer cleared nothing: go back so that the real reset after this example does
      visit probe_page
    end

    context 'on a Chrome that rejects the wildcard origin (Chrome 158+)' do
      it 'still clears cookies and local storage' do
        leave_state_behind

        commands = cdp_commands_with(wildcard_origin: :rejected) { page.reset! }

        expect(commands.map(&:first)).to include('Network.clearBrowserCookies')
        expect(browser_state).to include(clean_cookie_and_local_storage)
      end

      it 'clears them when an unload alert interrupts the reset' do
        leave_state_behind
        interrupt_next_reset_with_unload_alert

        cdp_commands_with(wildcard_origin: :rejected) { page.reset! }

        expect(browser_state).to include(clean_cookie_and_local_storage)
      end

      it 'clears them when the test leaves an alert open' do
        leave_state_behind
        page.execute_script("setTimeout(function () { alert('left open') }, 0)")
        sleep 0.2 # let the alert open

        cdp_commands_with(wildcard_origin: :rejected) { page.reset! }

        expect(browser_state).to include(clean_cookie_and_local_storage)
      end

      # A browser only starts with its first visit, and Capybara only then makes the driver a Chrome one
      it 'clears the page a new browser opened first, even after the test has left it' do
        Capybara.using_session(:new_browser) do
          leave_state_behind
          visit 'about:blank'

          cdp_commands_with(wildcard_origin: :rejected) { page.reset! }

          expect(browser_state).to include(clean_cookie_and_local_storage)
        ensure
          page.driver.quit
        end
      end

      it 'clears the local storage with the next reset when clearing it failed' do
        leave_state_behind

        cdp_commands_with(wildcard_origin: :rejected, fail_once: 'Storage.clearDataForOrigin') do
          expect { page.reset! }.to raise_error(Selenium::WebDriver::Error::UnknownError)
          page.reset!
        end

        expect(browser_state).to include(clean_cookie_and_local_storage)
      end
    end
  end

  # Driver of the system specs (driven_by :selenium in rails_helper)
  describe 'with the system spec driver', type: :system, order: :defined do
    it_behaves_like 'a browser emptied between examples'
  end
end
