require 'rails_helper'

# Browser tests are only independent if Capybara empties the browser between them. Capybara 3.40.0
# cannot do that on Chrome 158+ without spec/support/capybara_chrome_reset.rb, and rescuing its error
# instead would leave the cookies and storage of one test in the next. These examples fail in both cases.
RSpec.describe 'Browser session reset' do
  # A static file: any page of the app's origin can hold cookies and storage, and this one needs no data
  PROBE_PAGE = '/robots.txt'.freeze
  CLEAN_STATE = { 'cookie' => '', 'local' => nil, 'session' => nil }.freeze
  USED_STATE = { 'cookie' => 'reset_probe=left-behind', 'local' => 'left-behind', 'session' => 'left-behind' }.freeze

  def leave_state_behind
    visit PROBE_PAGE
    page.execute_script(<<~JS)
      document.cookie = 'reset_probe=left-behind; path=/';
      localStorage.setItem('reset_probe', 'left-behind');
      sessionStorage.setItem('reset_probe', 'left-behind');
    JS
  end

  def browser_state
    visit PROBE_PAGE
    page.evaluate_script(<<~JS)
      ({ cookie: document.cookie,
         local: localStorage.getItem('reset_probe'),
         session: sessionStorage.getItem('reset_probe') })
    JS
  end

  # The CDP commands a block sends, with +wildcard_origin+ deciding what Chrome answers to
  # Storage.clearDataForOrigin(origin: '*'): accepted before Chrome 158, an error since
  def cdp_commands_with(wildcard_origin:)
    commands = []
    allow(page.driver).to receive(:execute_cdp).and_wrap_original do |original, command, params = {}|
      commands << [command, params]
      next original.call(command, params) unless params[:origin] == '*'
      raise Selenium::WebDriver::Error::InvalidArgumentError, '* is not a valid URL' if wildcard_origin == :rejected

      {}
    end
    yield
    commands
  ensure
    # The reset after the example has to reach the real browser again
    allow(page.driver).to receive(:execute_cdp).and_call_original
  end

  shared_examples 'a browser emptied between examples' do
    it 'lets an example leave a cookie and storage behind' do
      leave_state_behind

      expect(browser_state).to eq(USED_STATE)
    end

    it 'starts the next example without the cookie and storage of the one before' do
      expect(page.driver.browser.manage.all_cookies).to be_empty
      expect(browser_state).to eq(CLEAN_STATE)
    end
  end

  # Driver of the JavaScript feature specs, and the one Cucumber registers under the same name
  describe 'with the feature spec driver', type: :feature, js: true, order: :defined do
    it_behaves_like 'a browser emptied between examples'

    it 'keeps to the one wildcard command on a Chrome that accepts it (before Chrome 158)' do
      leave_state_behind

      commands = cdp_commands_with(wildcard_origin: :accepted) { page.reset! }

      expect(commands).to eq([['Storage.clearDataForOrigin', { origin: '*', storageTypes: 'cookies,local_storage' }]])
    end

    # Session storage is left out here: a Chrome before 158 only empties it through the wildcard
    # command this example takes away, while Chrome 158+ empties it along with the local storage.
    # The examples above check it on the Chrome that is really running.
    it 'still clears cookies and local storage on a Chrome that rejects the wildcard origin (Chrome 158+)' do
      leave_state_behind

      commands = cdp_commands_with(wildcard_origin: :rejected) { page.reset! }

      expect(commands.map(&:first)).to include('Network.clearBrowserCookies')
      expect(browser_state).to include(CLEAN_STATE.slice('cookie', 'local'))
    end
  end

  # Driver of the system specs (driven_by :selenium in rails_helper)
  describe 'with the system spec driver', type: :system, order: :defined do
    it_behaves_like 'a browser emptied between examples'
  end
end
