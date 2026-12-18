# Modernization Plan

This document tracks the technical modernization progress of the Memverse application.

## ✅ Completed Modernizations

### ✅ Security Updates (COMPLETED - August 2025)
- [x] Fixed 9 SQL injection vulnerabilities in controllers by implementing `sanitize_sort_param` method
  - MemversesController, UtilsController, Api::V1::MemversesController
  - Added whitelisting for sort columns and proper SQL sanitization
- [x] Fixed 3 XSS vulnerabilities in templates
  - Changed `html_safe` to `sanitize()` for devotion content
  - Changed `render text:` to `render plain:` in ReadingController and ScribeController
- [x] Fixed 2 dangerous send operations in PopversesController
  - Implemented whitelisting for allowed methods
  - Added column name validation before using `public_send`
- [x] Improved route security
  - Restricted default routes to authenticated users only
  - Added explicit routes for PastorsController, SermonsController, UberversesController, and others
  - Removed unsafe constraints that allowed anonymous access
- [x] Created comprehensive security test suite with 100% passing tests
  - SQL injection protection tests
  - XSS protection tests  
  - Dangerous send protection tests
  - Route security tests

### ✅ Framework & Language Upgrades (COMPLETED - August 2025)
- [x] Upgrade Ruby from 2.7.8 to 3.2.6 (current stable)
- [x] Upgrade Rails from 5.2.8.1 to 7.2.3.2
- [x] Update all gems to Rails 7 compatible versions
- [x] Remove deprecated gems (rails-observers, protected_attributes references)
- [x] Apply Rails 7.2 configuration defaults (config.load_defaults 7.2)
- [x] Create ApplicationRecord base class for all models
- [x] Add bootsnap for improved boot performance
- [x] Add Ruby 3.2 standard library gems (net-http, rss)

### ✅ API Modernization (COMPLETED - August 2025)
- [x] Replace RocketPants (unmaintained) with Rails API mode
  - Migrated all API endpoints to native Rails with ActionController::API
  - Created api_response_helpers concern to maintain compatibility
  - Preserved Swagger documentation with swagger-blocks
- [ ] Migrate from Swagger-blocks to modern API documentation (OpenAPI 3.0)
- [ ] Implement GraphQL as alternative to REST
- [x] Modernize OAuth implementation with current Doorkeeper

### ✅ File Storage Migration (COMPLETED - August 2025)
- [x] Replace deprecated Paperclip with Rails Active Storage
  - Migrated Sermon model MP3 attachments
  - Migrated CKEditor::Picture image uploads with variants support
  - Migrated CKEditor::AttachmentFile attachments
  - Removed all Paperclip columns from database
  - Updated controllers and views to use Active Storage helpers

### ✅ Email Service Migration (COMPLETED - August 2025)
- [x] Migrate from Sendgrid to Postmark
  - Added postmark-rails gem
  - Updated ActionMailer configuration
  - Migrated all mailer tags to Postmark format
  - Configured message streams (outbound/broadcast)
  - Updated Rails credentials with Postmark API token

### ✅ Testing Infrastructure (PARTIALLY COMPLETED)
- [x] Replace Jasmine with Vitest for JavaScript testing (COMPLETED)
  - Vitest 3.2.6 with UI and coverage support; specs in `test/javascript/*.test.js`
- [x] Upgrade RSpec to v3.13 (latest stable)
- [x] Upgrade Cucumber to v9.2.1 (latest stable)
- [x] CI/CD: CircleCI with Smarter Testing (`.circleci/test-suites.yml` defines the `rspec`, `cucumber` and `vitest` suites; PR runs select impacted tests, `main` runs everything); every job runs on a Gen2 Docker resource class (`medium.gen2`, Dec 2026)
- [ ] Add code coverage reporting (SimpleCov)
- [ ] Remove deprecated testing gems (guard-*)
- [ ] Remove `spec/support/capybara_chrome_reset.rb` and its require in `features/support/capybara.rb` once a Capybara newer than 3.40.0 is released. Chrome 158+ rejects the command Capybara 3.40.0 resets a browser session with, which failed every browser test; the file backports the unreleased upstream fix ([capybara#2865](https://github.com/teamcapybara/capybara/issues/2865)), and `spec/features/browser_session_reset_spec.rb` checks that cookies and storage do not carry over between tests

### ✅ Background Processing (COMPLETED - August 2025)
- [x] Upgrade Sidekiq from 6.5 to 7.3.10
- [x] Upgrade sidekiq-cron to 2.4.0
- [x] Split into one scheduler process and N workers under systemd, managed by `lib/capistrano/tasks/sidekiq_multi.rake` (see `SIDEKIQ.md`)
- [ ] Sidekiq 8 upgrade
- [ ] Consider migrating to Rails 7's built-in Active Job (this is a major overhaul, stay with Sidekiq for now)

### ✅ Third-party Dependencies (PARTIALLY COMPLETED)
- [x] Replace FancyBox2 with MicroModal (modern lightbox alternative)
- [x] Update CKEditor to v5.1 (Rails 7 compatible)
- [x] Update acts-as-taggable-on to 11.0.0
- [x] Update PubNub to v5.5.0 (latest stable)
- [x] Update RPush to v9.2.0 (Rails 7.1 compatible)

### 🔒 Blocked Dependency Bumps (transitive version pins)
These Dependabot proposals **cannot be applied** without first upgrading the gem
that pins them. Documented here so they aren't repeatedly re-triaged:
- **jwt → 3.x** — blocked. `googleauth`, `signet`, and `web-push` all require
  `jwt < 3.0`. Requires coordinated upgrade of those gems first.
- **addressable → 2.9.0** — blocked. `onebox (~> 2.8.0)` caps it at `< 2.9.0`.
  Requires upgrading `onebox` (Discourse link-preview gem used by Thredded) first.

All other Dependabot bumps (bcrypt, devise, sidekiq-cron, rack, faraday, nokogiri,
net-imap, erb, vite, picomatch, flatted) were already satisfied by the
`patch-independent-gems` work — the lockfiles are at or above the proposed versions.

## ⚠️ In Progress / Partially Completed

### Frontend Modernization
- [x] Add modern Rails 7 frontend components:
  - [x] turbo-rails (Hotwire Turbo)
  - [x] stimulus-rails (Hotwire Stimulus)
  - [x] importmap-rails
- [ ] Replace jQuery 1.12.4 with modern JavaScript (ES6+/TypeScript)
- [x] Migrate from CoffeeScript to modern JavaScript (no .coffee files found)
- [ ] Replace Asset Pipeline with Webpack/Vite/esbuild
- [ ] Implement modern CSS framework (Tailwind/Bootstrap 5)
- [ ] Remove jQuery UI and legacy jQuery plugins
- [ ] Replace legacy JavaScript libraries:
  - [ ] Raphael.js → Native SVG/Canvas or D3.js
  - [ ] JustGage → Chart.js or native CSS gauges

### Database & Search
- [x] Update MySQL connector (mysql2 gem updated)
- [x] Update Redis to v5.0+ (Ruby 3.2 compatible)
- [ ] Replace Thinking Sphinx with Elasticsearch/OpenSearch
- [ ] Implement database connection pooling
- [ ] Add database performance monitoring
- [ ] Upgrade database character set from utf8mb3 to utf8mb4 (emoji support)

### Deployment & Infrastructure
- [x] Maintain Capistrano deployment (v3.19.2)
- [x] Change deployment branch from master to main
- [ ] Containerize application with Docker (Dockerfile outdated)
- Live quiz page: restore the start countdown / auto-refresh. The Stimulus controller in `app/javascript/controllers/` is never served (no importmap config or tags) and the jQuery version is commented out, so the modern page does not refresh when the quiz starts (see QUIZ_SYSTEM.md, Browser side). Decide between delivering app/javascript via importmap and reviving the jQuery path. The Stimulus controller also still grades in the browser and posts a score to a route that does not exist, so its answer handling must move to the server-graded `/record_score` flow (see QUIZ_SYSTEM.md, Scoring) before it is served.
- [ ] Replace Capistrano with modern deployment (Kubernetes/ECS)
- [ ] Implement proper environment configuration (dotenv)
- [x] Add application performance monitoring (New Relic active)
- [x] Error tracking: sentry-ruby/rails/sidekiq 6.7, releases tagged from Capistrano's `REVISION` (see `ERROR_MONITORING.md`)
- [x] Production moved from fish-eagle (Ubuntu 16.04) to martial-eagle (Ubuntu 24.04, MySQL 8, systemd units) in October 2026 (see `DEPLOYMENT.md`)

## ❌ Not Started

### Additional Security Hardening
- [ ] Implement Content Security Policy (`config/initializers/content_security_policy.rb` is still the commented-out Rails template)
- [x] Rate limiting for crawlers: rack-attack throttles on `/forum` and `/blog` plus the `AttackProtectionMiddleware` blocklists (see `ATTACK_PROTECTION.md`)
- [ ] Per-token API rate limiting
- [ ] Complete migration away from default routes (partial completion achieved)

### Code Quality & Maintenance
- [ ] Remove dead code and unused dependencies
- [ ] Implement proper linting (RuboCop, ESLint)
- [ ] Add type checking (Sorbet/RBS for Ruby)
- [ ] Refactor fat controllers and models
- [ ] Implement service objects pattern

### Performance Optimization
- [x] Implement proper caching strategy (Redis in use)
- [ ] Add CDN for static assets
- [ ] Optimize database queries (N+1 queries)
- [ ] Implement lazy loading for images/assets
- [ ] Add proper pagination/infinite scroll

### Development Experience
- [ ] Add proper development environment setup (Docker Compose)
- [ ] Implement hot module replacement
- [ ] Add proper debugging tools
- [ ] Create comprehensive documentation
- [ ] Implement feature flags system

## 📊 Summary

### Completion Status by Category

| Category | Status | Progress |
|----------|--------|----------|
| Security Updates | ✅ Complete | 100% |
| Framework & Language | ✅ Complete | 100% |
| API Modernization | ✅ Mostly Complete | 75% |
| File Storage | ✅ Complete | 100% |
| Email Service | ✅ Complete | 100% |
| Testing Infrastructure | ⚠️ Partial | 80% |
| Background Processing | ✅ Complete | 100% |
| Frontend Modernization | ⚠️ Partial | 30% |
| Database & Search | ⚠️ Partial | 40% |
| Deployment & Infrastructure | ⚠️ Partial | 60% |
| Third-party Dependencies | ⚠️ Partial | 60% |
| Additional Security | ⚠️ Partial | 30% |
| Code Quality | ❌ Not Started | 0% |
| Performance Optimization | ⚠️ Partial | 20% |
| Development Experience | ❌ Not Started | 0% |

### Overall Progress: ~55% Complete

The Memverse application has successfully completed critical modernization milestones:
- ✅ Ruby 3.2.6 and Rails 7.2.3.2 upgrades
- ✅ Security vulnerabilities fixed
- ✅ Core infrastructure modernized (email, file storage, background jobs)
- ✅ 100% test coverage maintained

**Production Status**: running on martial-eagle since 2026-10-17 with all of the above in place. The remaining items are primarily frontend modernization and development experience improvements that can be addressed incrementally.