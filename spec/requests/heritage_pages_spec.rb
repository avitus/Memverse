require 'rails_helper'

RSpec.describe 'Heritage staging pages', type: :request do
  around do |example|
    original = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '1'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = original
  end

  it 'keeps passage review primary and takes learners directly to practice' do
    member = FactoryBot.create(:user)
    FactoryBot.create(:memverse, user: member)
    sign_in member
    get root_path
    header = Nokogiri::HTML(response.body).at_css('.heritage-header')
    expect(header.at_xpath(".//a[text()='Practice']")['href']).to eq(drill_verse_path)
    expect(header.at_xpath(".//a[text()='Review passages']")['href']).to eq(passage_review_path)
    expect(header.css('summary').map(&:text)).to include('Account')
    expect(header.css('a').map { |link| link['href'] }).not_to include(search_verse_path)
  end

  it 'previews unpracticed verses even when review is later and preserves the Classic drill' do
    member = FactoryBot.create(:user, auto_work_load: false)
    current = FactoryBot.create(:memverse, user: member)
    upcoming = FactoryBot.create(:memverse, user: member)
    FactoryBot.create(:memverse, user: member)
    current.update_columns(last_tested: Date.today - 1)
    upcoming.update_columns(last_tested: Date.today - 1, next_test: Date.today + 3, test_interval: 5)
    sign_in member
    get drill_verse_path, params: { verseguess: '</textarea><b>Draft</b>' }
    practice = Nokogiri::HTML(response.body).at_css('.practice')
    expect(practice.at_css('h1').text).to eq(current.verse.ref_long)
    expect(practice.css('li').map(&:text)).to eq([upcoming.verse.ref_long])
    expect(practice.at_css('textarea').text.strip).to eq('</textarea><b>Draft</b>')

    ENV['MEMVERSE_HERITAGE'] = '0'
    get drill_verse_path
    expect(response.body).to include('id="mark_drill"', 'observe_field')
    expect(response.body).not_to include('practice-sheet')
  end

  it 'exposes discovery, a no-account review, and help from public pages' do
    get root_path
    destinations = Nokogiri::HTML(response.body).css('a').map { |link| link['href'] }
    expect(destinations).to include(popular_path, leaderboard_path, demo_path)
    expect(Nokogiri::HTML(response.body).at_css('.full-review').text).to eq('Try one verse →')
    get demo_path
    demo = Nokogiri::HTML(response.body).at_css('[data-review-demo]')
    expect(demo.at_css('textarea')).to be_present
    expect(demo.at_css('h1').text).to eq('Try one verse')
    expect(demo.at_css('[data-check-recall]').text).to eq('Check my recall')
    get faq_path
    document = Nokogiri::HTML(response.body)
    topics = document.css('[aria-label="Help topics"] a').map { |link| link['href'] }
    expect(topics).to contain_exactly(tutorial_path, supermemo_path, contact_path)
    answers = document.css('.heritage-faq-answer')
    expect(answers.text).to include(
      'Check Text verification for Verified, Error reported, Awaiting verification or Editable.',
      'Reference Recall normally tests the first verse of each passage.',
      'Type each missing word in its blank.', 'full-verse typing screen',
      'Feedback stops when the review interval reaches 90 days unless you choose to keep it on.',
      'Memverse starts pending verses when your estimated daily review time falls below your target.'
    )
    expect(answers.text).not_to match(/rightmost column|hopefully check|uncheck this box/)
    expect(answers.css('a').map { |link| link['href'] }).to include(check_verses_path)
    get mission_path
    links = Nokogiri::HTML(response.body).css('#heritage-main a')
    expect(links.map(&:text)).to eq(['Try the demo →'])
    expect(links.first['href']).to eq(demo_path)
  end

  it 'shows signed-in members the mission statement without a volunteer link' do
    sign_in FactoryBot.create(:user)
    get mission_path
    main = Nokogiri::HTML(response.body).at_css('#heritage-main')
    expect(main.text).to include('Mission Statement')
    expect(main.css('a').map { |link| link['href'] }).not_to include(volunteer_path)
  end

  it 'preserves ranking links and identifies each board and its scoring rules' do
    boards = {
      leaderboard_path => ['Individual leaderboard', '250 members', 'Reference recall'],
      churchboard_path => ['Church leaderboard', '70 churches', 'Verses memorized'],
      groupboard_path => ['Group leaderboard', '70 groups', 'Verses memorized'],
      stateboard_path => ['State leaderboard (USA)', '50 states', 'Verses memorized'],
      countryboard_path => ['Country leaderboard', '25 countries', 'Verses memorized'],
      referralboard_path => ['Referral leaderboard', '50 members', 'Referral points']
    }
    boards.each do |path, (heading, places, column)|
      get path
      document = Nokogiri::HTML(response.body)
      links = document.css('[aria-label="Leaderboard filters"] a')
      expect(links.map { |link| link['href'] }).to eq(boards.keys)
      expect(links.select { |link| link['aria-current'] == 'page' }.map { |link| link['href'] }).to eq([path])
      expect(document.css('#heritage-main h1, #heritage-main h2').map(&:text)).to eq([heading])
      expect(document.css('th').map(&:text)).to include(column)
      expect(document.text).not_to include('The following table shows')
      expect(document.at_css('.heritage-rankings').text).to include("Top #{places} by", 'Memverse statistics')
      if path == referralboard_path
        expect(document.text).to include('½ point if inactive', 'Each person they refer earns you ¼ point.')
      else
        expect(document.text).to include('Only members active in the past month count.')
      end
    end
  end

  it 'shows visitors the latest global snapshot without exposing member history' do
    DailyStats.create!(entry_date: Date.yesterday, users_active_in_month: 999)
    DailyStats.create!(entry_date: Date.current, users_active_in_month: 1300, memverses_memorized: 8765)
    DailyStats.create!(entry_date: Date.current, segment: 'United States', users_active_in_month: 10)
    get memverse_clock_path
    document = Nokogiri::HTML(response.body)
    expect(document.at_css('.clock-page h1').text).to eq('Memverse statistics')
    expect(document.at_css('.clock-totals').text).to include('Active members 1,300', 'Verses memorized 8,765', 'Verses in progress —')
    expect(document.at_css('#heritage-statistics[data-rows]')).to be_nil
    expect(document.at_css('.clock-back')['href']).to eq(leaderboard_path)
  end

  it 'handles missing snapshots and keeps Classic on the original chart' do
    get memverse_clock_path
    expect(response.body).to include('No community statistics are available yet.')
    ENV['MEMVERSE_HERITAGE'] = '0'
    DailyStats.create!(entry_date: Date.current, users_active_in_month: 1300)
    get memverse_clock_path
    expect(response.body).to include('Global Statistics', '/global_data.json', '1,300 active users')
    expect(response.body).not_to include('heritage-statistics')
  end

  it 'renders real authentication forms with accessible password controls' do
    {
      new_user_session_path => ['Sign in.', '/users/sign_in'],
      new_user_registration_path => ['Create a free account', '/users'],
      new_user_password_path => ['Forgot your password?', '/users/password'],
      new_user_confirmation_path => ['Resend confirmation email', '/users/confirmation']
    }.each do |path, (heading, action)|
      get path
      expect(response).to have_http_status(:ok)
      document = Nokogiri::HTML(response.body)
      expect(document.at_css('#auth-title').text).to eq(heading)
      expect(document.at_css('.heritage-auth-aside .heritage-eyebrow').text).to eq('Memverse')
      expect(document.at_css('.heritage-auth-aside').text).not_to include('Free to use. A practice for life.')
      expect(document.at_css('.heritage-auth-aside blockquote').text).to include(
        'I have hidden your word in my heart that I might not sin against you.', 'Psalm 119:11 · NIV'
      )
      expect(document.at_css('form.heritage-auth-form')['action']).to eq(action)
      expect(document.at_css('label[for="user_email"]')).to be_present
      expect(document.css('a[href*="designs.magicpath"]')).to be_empty
    end
  end

  it 'keeps the sign-in and registration forms focused on the fields and account links' do
    [new_user_session_path, new_user_registration_path].each do |path|
      get path
      form = Nokogiri::HTML(response.body).at_css('.heritage-auth-layout')
      expect(form.css('.heritage-auth-aside h2, .heritage-auth-aside p')).to be_empty
      expect(form.css('.heritage-auth-panel > .heritage-eyebrow, .heritage-auth-panel > .heritage-muted')).to be_empty
      expect(form.at_css('.heritage-auth-panel > h1 + form')).to be_present
      if path == new_user_session_path
        expect(form.at_css('input[type=submit]')['value']).to eq('Sign in')
        expect(form.css('a').map { |a| a['href'] }).to include(new_user_password_path, new_user_confirmation_path)
      else
        expect(form.at_css('label[for="user_name"]').text).to eq('Name')
        expect(form.text).not_to include('Your name on Memverse.')
        expect(form.at_css('#password-help')).to be_present
      end
    end
  end

  it 'keeps the email instructions without the recovery and confirmation slogans' do
    {
      new_user_password_path => 'Enter the email address you use for Memverse.',
      new_user_confirmation_path => 'Enter your email address to receive a new confirmation link.'
    }.each do |path, instruction|
      get path
      page = Nokogiri::HTML(response.body)
      expect(page.css('.heritage-auth-aside h2, .heritage-auth-aside p')).to be_empty
      expect(page.at_css('.heritage-auth-panel > .heritage-muted').text).to eq(instruction)
    end
  end

  it 'keeps settings guidance and distinguishes email changes from cancellations' do
    user = FactoryBot.create(:user, confirmed_at: Time.current)
    user.update_column(:unconfirmed_email, 'pending@example.com')
    sign_in user
    get edit_user_registration_path
    panel = Nokogiri::HTML(response.body).at_css('section.heritage-account-panel')
    expect(panel.css('h1, h2, .heritage-eyebrow').map(&:text)).to eq(['Account access and password'])
    expect(panel.text).not_to include('Update your name, email, or password.')
    expect(panel.text).to include('Leave blank to keep your current password.', 'Waiting for confirmation of pending@example.com.')
    expect(I18n.t('devise.registrations.update_needs_confirmation', locale: :en))
      .to end_with('Follow the link in the email to confirm your new address.')
    expect(I18n.t('devise.registrations.destroyed', locale: :en))
      .to eq('Bye! Your account was successfully cancelled. We hope to see you again soon.')
  end

  it 'preserves reset tokens and displays invalid confirmation feedback' do
    get edit_user_password_path, params: { reset_password_token: 'sample-token' }
    expect(response).to have_http_status(:ok)
    expect(Nokogiri::HTML(response.body).at_css('input[name="user[reset_password_token]"]')['value']).to eq('sample-token')
    expect(response.body).to include('Psalm 119:11 · NIV', 'Your verses and progress stay with your account.',
                                     'At least 6 characters. Use a unique password.')
    expect(response.body).not_to include('Ready for a fresh start.', 'Set a new password to return to your account.')
    expect(response.body).not_to include('Free to use. A practice for life.')
    get user_confirmation_path, params: { confirmation_token: 'invalid-token' }
    expect(response.body).to include('Confirmation token is invalid', 'Resend confirmation email')
  end

  it 'renders signed-in pages using the user’s data and existing form actions' do
    user = FactoryBot.create(:user, confirmed_at: Time.current)
    FactoryBot.create(:memverse, user: user)
    FactoryBot.create(:progress_report, user: user)
    sign_in user
    [test_verse_quick_path, manage_verses_path, add_verse_path, progress_path, update_profile_path, edit_user_registration_path, user_path(user), passage_review_path].each do |path|
      get path
      expect(response).to have_http_status(:ok), "#{path}: #{response.status}"
      expect(response.body).to include('mv-heritage', 'heritage_application', 'heritage-footer')
      expect(response.body).not_to include('designs.magicpath.ai', 'Experimental - Use with Caution!')
      expect(response.body).to include('heritage-manage-verses') if path == manage_verses_path
      if path == passage_review_path
        document = Nokogiri::HTML(response.body)
        expect(document.at_css('#heritage-passage-review[data-config]')).to be_present
        expect(document.at_css('.heritage-review-header #heritage-passage-tools')).to be_present
        expect(response.body).to include('heritage_passage_review')
      end
      expect(response.body).to include('heritage-progress') if path == progress_path
      if path == add_verse_path
        root = Nokogiri::HTML(response.body).at_css('#heritage-add-verse')
        expect(root['data-translation']).to be_present
        expect(JSON.parse(root['data-owned']).size).to eq(1)
        expect(response.body).to include('heritage_add_verse')
      end
    end
  end

  it 'omits self-navigation, preserves the legacy detail, and limits personal controls to the owner' do
    mv = FactoryBot.create(:memverse)
    sign_in mv.user
    get memory_verse_path(mv)
    document = Nokogiri::HTML(response.body)
    expect(document.at_css('.verse-neighbors')).to be_nil
    expect(document.at_css('.verse-tag-editor')).to be_present
    expect(document.at_css('.verse-tag-group.community form')).to be_nil

    sign_out mv.user
    sign_in FactoryBot.create(:user, confirmed_at: Time.current)
    get memory_verse_path(mv)
    expect(Nokogiri::HTML(response.body).css('.verse-detail form')).to be_empty
    expect(response.body).to include('Personal tags')

    ENV['MEMVERSE_HERITAGE'] = '0'
    get memory_verse_path(mv)
    expect(Nokogiri::HTML(response.body).at_css('#show-verse').text.strip).to eq(mv.verse.text)
  end

  it 'preserves the schedule and restores the interval-based status after repeated pause requests' do
    mv = FactoryBot.create(:memverse)
    mv.update_columns(status: 'Memorized', test_interval: 35)
    sign_in mv.user
    2.times { post toggle_mv_status_path(mv), params: { review_state: 'paused' } }
    expect(mv.reload.status).to eq('Pending')
    post toggle_mv_status_path(mv), params: { review_state: 'active' }
    expect(response).to redirect_to(memory_verse_path(mv, anchor: 'review-schedule'))
    expect(mv.reload.status).to eq('Memorized')
    expect(mv.test_interval).to eq(35)
    get toggle_mv_status_path(mv, format: :json)
    expect(response.parsed_body).to eq('mv_status' => 'Pending')
  end

  it 'lets a tag administrator add a community tag from the detail page' do
    mv = FactoryBot.create(:memverse, verse: FactoryBot.create(:verse, chapter: 121))
    mv.user.roles << Role.find_or_create_by!(name: 'admin')
    sign_in mv.user
    get memory_verse_path(mv)
    expect(Nokogiri::HTML(response.body).at_css('.community .verse-tag-editor form')['action']).to eq(add_verse_tag_verses_path)
    post add_verse_tag_verses_path, params: { id: mv.verse_id, memory_verse_id: mv.id, value: 'Creation' }
    expect(response).to redirect_to(memory_verse_path(mv, anchor: 'verse-tags'))
    expect(mv.verse.reload.tags.pluck(:name)).to include('Creation')
  end

  it 'renders article excerpts and full articles with native comment links' do
    author = FactoryBot.create(:user, admin: true)
    blog = Bloggity::Blog.create!(title: 'Memverse Blog', url_identifier: 'main')
    post = Bloggity::BlogPost.create!(blog: blog, posted_by: author, title: 'Remembering Scripture',
      body: '<p>' + ('Scripture is a lasting treasure. ' * 20) + '</p>', fck_created: true, is_complete: true)
    get "/blog/#{blog.id}"
    expect(response).to have_http_status(:ok)
    index = Nokogiri::HTML(response.body)
    expect(index.at_css('h1').text).to eq('The Memverse journal')
    expect(index.at_css('.one_blog h2 a').text).to eq(post.title)
    expect(index.at_css('.one_blog p').text).to end_with('…')
    expect(index.at_css('#side_nav_container input[type=search]')).to be_present
    expect(index.text).not_to include('Words for the journey.', 'Search the journal', 'Explore the journal', 'Read article')
    expect(index.css('.one_blog a[data-method=delete]')).to be_empty
    sign_in author
    get "/blog/#{blog.id}/#{post.id}"
    expect(response).to have_http_status(:ok)
    expect(response.body).to include(post.body)
    expect(response.body).not_to include('addthis_widget.js')
    actions = Nokogiri::HTML(response.body).css('.one_blog a[data-confirm]')
    expect(actions.map { |link| [link.text, link['data-confirm']] }).to include(
      ['Delete article', 'Delete this article?'], ['Close commenting', 'Close this article to new comments?']
    )
    expect(actions.find { |link| link.text == 'Delete article' }['data-method']).to eq('delete')
  end

  it 'uses the shared design at the public entry point and preserves the legacy fallback' do
    get '/'
    expect(response).to have_http_status(:ok)
    expect(response.body).to include('Treasure God’s word.', 'heritage_application', 'heritage-header', 'heritage-footer')
    expect(response.body).not_to include('id="narrow-login"', 'id="banner-bg"')
    document = Nokogiri::HTML(response.body)
    expect(document.css('.how-grid article').length).to eq(3)
    landing = document.at_css('.landing-hero')
    expect(landing.at_css('h1').text).to include('Treasure God’s word.', 'Know it by heart.')
    expect(landing.text).to include('obey', 'Psalm 119:11 · NIV', 'Try a missing-word exercise')
    expect(landing.at_css('cite a')['href']).to end_with('version=NIV')
    expect(landing.at_css('.sample-visual').text).to include('Psalm 23:1 · NIV', 'I shall not be in want.')
    expect(document.at_css('[data-demo-reading]').text).to include('I shall not be in want.')
    expect(document.at_css('[data-demo-instruction]').text).to eq('Read the verse carefully.')
    expect(document.at_css('[data-demo-status]').text).to be_empty
    expect(document.css('.hero-actions a:last-child, .final-invitation a').map(&:text)).to eq(['Create a free account'] * 2)
    expect(document.css('.community-links b').map(&:text)).to eq(['Forum', 'Live quiz', 'Blog', 'Leaderboards'])
    expect(document.at_css('.community-links small').text).to eq('Ask questions about memorizing Scripture')
    expect(document.at_css('.how-grid').text).to include('Rate how well you remembered each verse.')
    expect(document.css('.floating-label, .sample-status, .little-arrow, .section-intro, .final-invitation h2')).to be_empty
    expect(document.at_css('.lp').text).not_to match(/KJV|A growing collection|02 \/ Learn|03 \/ Remember|Commit this verse/)
    expect(document.at_css('#heritage-demo-answer')['aria-label']).to eq('Missing word in Psalm 23:1')
    expect(document.at_css('[data-demo-continue]')['href']).to eq(new_user_registration_path)
    expect(document.at_css('nav[aria-label="Main navigation"]').text).to include('How it works', 'Community')
    ENV['MEMVERSE_HERITAGE'] = '0'
    get '/'
    expect(response.body).to include('id="narrow-login"')
    expect(response.body).not_to include('heritage_application')
  end

  it 'uses NIV for public passages and keeps other translations available to signed-in readers' do
    niv = FactoryBot.create(:verse, translation: 'NIV')
    kjv = FactoryBot.create(:verse, chapter: niv.chapter, translation: 'KJV', text: 'Other translation')
    Popverse.create!(pop_ref: niv.ref_long, book: niv.book, chapter: niv.chapter, versenum: niv.versenum,
                     num_users: 10, niv: niv.id, niv_text: niv.text, kjv: kjv.id, kjv_text: kjv.text)
    %w[1 members 0].each do |mode|
      ENV['MEMVERSE_HERITAGE'] = mode
      get popular_path
      expect(response.body).to include(niv.text)
      expect(response.body).not_to include(kjv.text)
      [verse_path(kjv), show_vs_path(vs: kjv.id)].each do |path|
        get path
        expect(response.body).to include(niv.text, '[NIV]')
        expect(response.body).not_to include(kjv.text)
      end
    end
    ENV['MEMVERSE_HERITAGE'] = '1'
    sign_in FactoryBot.create(:user, translation: 'KJV')
    get popular_path
    expect(response.body).to include(kjv.text)
    get verse_path(kjv)
    expect(response.body).to include(kjv.text, '[KJV]')
  end

  it 'shows the signed-in account’s due reviews, streak and collection progress' do
    user = FactoryBot.create(:user, confirmed_at: Time.current, all_refs: true)
    verse = FactoryBot.create(:memverse, user: user)
    verse.update_columns(status: 'Memorized', next_test: Date.yesterday, next_ref_test: nil)
    FactoryBot.create(:progress_report, user: user, entry_date: Date.today, session_complete: true)
    FactoryBot.create(:memverse)
    sign_in user
    get '/'
    expect(response).to have_http_status(:ok)
    document = Nokogiri::HTML(response.body)
    home = JSON.parse(document.at_css('#heritage-home-dashboard')['data-config'])
    expect(home['heading']).to eq('Today’s review')
    expect(home['cards'].map { |card| [card['accessibleLabel'], card['path']] }).to eq([
      ['Review passages, 1 verse due today', passage_review_path],
      ['Review 1 reference due today', test_ref_path]
    ])
    expect(home['cards'].map { |card| card['primary'] }).to eq([true, false])
    expect(home['streak']).to include('value' => '1', 'unit' => 'day')
    expect(home['collection']).to include('memorized' => 1, 'total' => 1, 'value' => '1', 'remainingText' => 'of 1')
    expect(response.body).to include('heritage_home_dashboard')
    navigation = document.at_css('nav[aria-label="Main navigation"]')
    expect(navigation.css('a').find { |link| link.text == 'Review passages' }['href']).to eq(passage_review_path)
    expect(navigation.css('a').find { |link| link.text == 'Today' }['href']).to eq(root_path)

    verse.update_columns(next_test: Date.tomorrow)
    get '/'
    home = JSON.parse(Nokogiri::HTML(response.body).at_css('#heritage-home-dashboard')['data-config'])
    expect(home['cards'].map { |card| card['count'] }).to eq([0, 1])
    expect(home['cards'].map { |card| card['primary'] }).to eq([false, true])
  end

  it 'shows two completed cards and zero progress for an empty collection' do
    sign_in FactoryBot.create(:user, confirmed_at: Time.current, translation: 'KJV')
    get '/'
    home = JSON.parse(Nokogiri::HTML(response.body).at_css('#heritage-home-dashboard')['data-config'])
    expect(home['cards'].map { |card| card['count'] }).to eq([0, 0])
    expect(home['cards'].map { |card| card['primary'] }).to eq([false, false])
    expect(home['streak']).to include('value' => '0', 'unit' => 'days')
    expect(home['collection']).to include('memorized' => 0, 'total' => 0)
  end

  it 'renders the canvas blog browse, category, tag, and archive states' do
    author = FactoryBot.create(:user, admin: true)
    blog = Bloggity::Blog.create!(title: 'Memverse Blog', url_identifier: 'main')
    category = Bloggity::BlogCategory.create!(name: 'Memorization', blog: blog)
    post = Bloggity::BlogPost.create!(blog: blog, posted_by: author, title: 'Scripture practice', body: 'A&nbsp;lasting treasure. &lt;img src=x onerror=alert(1)&gt;', category: category, is_complete: true)
    allow(Bloggity::BlogPost).to receive(:search).and_return([post])
    get '/blog/blog_search', params: {search_param: 'Scripture'}
    expect(response).to have_http_status(:ok)
    search_document = Nokogiri::HTML(response.body)
    expect(search_document.at_css('h1').text).to eq('Search articles')
    expect(search_document.at_css('.heritage-blog-search label').text).to eq('Title or words')
    expect(search_document.at_css('.heritage-blog-search input[type=submit]')['value']).to eq('Search')
    expect(search_document.at_css('.one_blog h2 a').text).to eq(post.title)
    expect(search_document.at_css('.one_blog p').text).to include("A\u00a0lasting treasure.")
    expect(search_document.at_css('.one_blog p').text).not_to end_with('…')
    expect(search_document.css('.one_blog img')).to be_empty
    expect(search_document.at_css('.heritage-article-taxonomy').text).to include('Memorization')
    allow(Bloggity::BlogPost).to receive(:search).and_return([])
    get '/blog/blog_search', params: {search_param: 'nosucharticle'}
    empty = Nokogiri::HTML(response.body)
    expect(empty.at_css('.heritage-search-results').text).to include('Try another word.')
    expect(empty.css('a').count { |link| link.text.downcase.include?('all articles') }).to eq(1)
    get "/blog/#{blog.id}", params: {category_id: category.id}
    expect(Nokogiri::HTML(response.body).at_css('h1').text).to eq('Memorization')
    expect(response.body).to include('Clear filter')
    expect(response.body).not_to include('Filtering all blogs')
    category_link = Nokogiri::HTML(response.body).css('#side_nav_container a').find { |link| link.text == category.name }
    expect(category_link['href']).to include("category_id=#{category.id}")
    get "/blog/#{blog.id}", params: {tag_name: 'Memory'}
    expect(Nokogiri::HTML(response.body).at_css('h1').text).to eq('Articles tagged “Memory”.')
    expect(response.body).to include('Clear filter')
    expect(response.body).not_to include('Filtering all blogs')
    get "/blog/#{blog.id}", params: {page: 2}
    expect(Nokogiri::HTML(response.body).at_css('h1').text).to eq('From the archives.')
  end

end
