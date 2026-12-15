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
# This is the fix from Capybara's master branch (https://github.com/teamcapybara/capybara/issues/2865),
# which no release contains yet: send the same command as before, and only when Chrome rejects it
# clear all cookies and the local storage of the page being reset (Chrome 158+ empties that page's
# session storage along with it). An older Chrome, such as the one in CircleCI's
# cimg/ruby:3.2.6-browsers image, accepts the command and is reset as before. Storage of an origin
# other than that page's is not cleared on Chrome 158+; the browser tests only visit the Capybara
# server.
#
# REMOVE this file and its require in features/support/capybara.rb once Gemfile.lock has a
# Capybara newer than 3.40.0. The patch below already switches itself off on any other version,
# and spec/features/browser_session_reset_spec.rb keeps checking the behaviour either way.
module CapybaraChromeReset
  def reset!
    # As in Capybara: do not start a browser just to reset it
    return unless @browser

    switch_to_window(window_handles.first)
    window_handles.slice(1..).each { |win| close_window(win) }
    return super if chromedriver_version < 73

    timer = Capybara::Helpers.timer(expire_in: 10)
    begin
      origin = current_origin
      clear_storage unless uniform_storage_clear?
      @browser.navigate.to('about:blank')
      wait_for_empty_page(timer)
    rescue *unhandled_alert_errors
      accept_unhandled_reset_alert
      retry
    end

    clear_browser_data(origin)
  end

  private

  def clear_browser_data(origin)
    execute_cdp('Storage.clearDataForOrigin', origin: '*', storageTypes: storage_types_to_clear)
  rescue Selenium::WebDriver::Error::InvalidArgumentError
    # Chrome 158+ rejects the '*' origin, so clear all cookies and the storage of the page being reset
    execute_cdp('Network.clearBrowserCookies')
    return unless origin && clear_all_storage?

    execute_cdp('Storage.clearDataForOrigin', origin: origin, storageTypes: 'local_storage')
  end

  # Origin of the page the reset navigates away from, or nil when it is not a web page (about:blank)
  def current_origin
    origin = Addressable::URI.parse(current_url)&.origin
    origin if origin&.start_with?('http')
  end
end

if Capybara::VERSION == '3.40.0'
  # ChromeDriver is the module Capybara extends each Chrome driver with, so this covers every
  # registered Chrome driver: :selenium_chrome_headless in both suites and Rails' system test driver
  Capybara::Selenium::Driver::ChromeDriver.prepend(CapybaraChromeReset)
end
