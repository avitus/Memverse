# frozen_string_literal: true

require 'capybara'
require 'capybara/selenium/driver'

# WORKAROUND for a Capybara bug. Shared by both browser suites: RSpec loads every file in
# spec/support, Cucumber requires this one from features/support/capybara.rb.
#
# Capybara 3.40.0 ends each Chrome session reset with the DevTools command
# Storage.clearDataForOrigin(origin: '*'). Chrome 158 and later reject that origin
# ("invalid argument: * is not a valid URL"), so the reset after every browser test raised and
# left the test's cookies and storage in the browser for the next one.
#
# This follows the fix on Capybara's master branch (https://github.com/teamcapybara/capybara/issues/2865),
# which no release contains yet: send the same command as before, and only when Chrome rejects it
# clear all cookies and the local storage of each origin the test used (Chrome 158+ empties an
# origin's session storage along with it). An older Chrome, such as the one in CircleCI's
# cimg/ruby:3.2.6-browsers image, accepts the command and is reset as before.
#
# Unlike master, the origins are remembered from each visit and kept until they have been cleared.
# The page's address at reset time alone is not enough: an alert left open or raised on unload
# makes Capybara move to about:blank before the address can be read, and a clear that failed
# would be forgotten by the next reset. An origin a test only reaches by a link or redirect and
# leaves again before the reset is still not cleared on Chrome 158+; the browser tests only use
# the Capybara server.
#
# REMOVE this file and its require in features/support/capybara.rb once Gemfile.lock has a
# Capybara newer than 3.40.0. The patch below already switches itself off on any other version,
# and spec/features/browser_session_reset_spec.rb keeps checking the behaviour either way.
module CapybaraChromeReset
  # For every Selenium driver. The first visit is what starts the browser, and only then does
  # Capybara extend the driver with its Chrome module, so that module would miss the first page.
  module VisitedOrigins
    # Notes the origin of every page a test opens, for the Chrome reset to clear
    def visit(path)
      remember_origin(path)
      super
    end

    private

    # Origins of the web pages opened since browser data was last cleared
    def origins_to_clear
      @origins_to_clear ||= Set.new
    end

    # Adds the origin of +url+ unless it is not a web page (about:blank, data: URLs)
    def remember_origin(url)
      origin = Addressable::URI.parse(url)&.origin
      origins_to_clear << origin if origin&.start_with?('http')
    end
  end

  # For Chrome drivers: Capybara 3.40.0 reset with its last step, the clearing of browser data, replaced
  module Reset
    # Leaves the page, then clears the cookies and storage the test left behind
    def reset!
      # As in Capybara: do not start a browser just to reset it
      return unless @browser

      switch_to_window(window_handles.first)
      window_handles.slice(1..).each { |win| close_window(win) }
      return super if chromedriver_version < 73

      timer = Capybara::Helpers.timer(expire_in: 10)
      begin
        remember_origin(current_url)
        clear_storage unless uniform_storage_clear?
        @browser.navigate.to('about:blank')
        wait_for_empty_page(timer)
      rescue *unhandled_alert_errors
        accept_unhandled_reset_alert
        retry
      end

      clear_browser_data
    end

    private

    # Clears cookies and local storage; forgets the remembered origins only once that has worked
    def clear_browser_data
      execute_cdp('Storage.clearDataForOrigin', origin: '*', storageTypes: storage_types_to_clear)
      origins_to_clear.clear
    rescue Selenium::WebDriver::Error::InvalidArgumentError
      # Chrome 158+ rejects the wildcard origin, so clear all cookies and the storage of each origin used
      execute_cdp('Network.clearBrowserCookies')
      if clear_all_storage?
        origins_to_clear.each do |origin|
          execute_cdp('Storage.clearDataForOrigin', origin: origin, storageTypes: 'local_storage')
        end
      end
      origins_to_clear.clear
    end
  end
end

if Capybara::VERSION == '3.40.0'
  Capybara::Selenium::Driver.prepend(CapybaraChromeReset::VisitedOrigins)
  # ChromeDriver is the module Capybara extends each Chrome driver with, so this covers every
  # registered Chrome driver: :selenium_chrome_headless in both suites and the system test driver
  Capybara::Selenium::Driver::ChromeDriver.prepend(CapybaraChromeReset::Reset)
end
