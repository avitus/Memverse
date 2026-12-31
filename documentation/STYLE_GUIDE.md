# Memverse Style Guide

This document defines the visual design standards and coding conventions for the Memverse application.

## Table of Contents
1. [Color Palette](#color-palette)
2. [Typography](#typography)
3. [CSS/SASS Conventions](#csssass-conventions)
4. [Component Naming](#component-naming)
5. [Layout Patterns](#layout-patterns)
6. [JavaScript/jQuery Conventions](#javascriptjquery-conventions)
7. [Accessibility](#accessibility)
8. [Responsive Design](#responsive-design)

## Heritage staging redesign

The staging branch uses the Heritage 1.4 design language. `HeritageHelper#heritage_enabled?`
uses the signed-in member’s profile preference in `MEMVERSE_HERITAGE=members` mode.
Signed-out visitors see Classic except during registration, which uses Heritage. Set `MEMVERSE_HERITAGE=1` for local
preview or `MEMVERSE_HERITAGE=0` to restore the legacy presentation without changing data.
The implementation remains server-rendered Rails with progressive JavaScript; canvas preview
forms and sample data are not deployed.

`heritage_application.scss` is the redesign entry point. It places existing component mechanics
in a lower-priority `legacy` CSS cascade layer, then loads the Heritage foundations and page
patterns. Do not load `application.css` alongside it: that restores unlayered legacy styles.
The public homepage, signed-in Today page, navigation and footer use the same shell. Review passages
opens the passage reader. Review verses opens daily review. Practice opens the drill,
where Learn a verse opens the four-step exercise.

`heritage.scss` scopes foundation tokens and page components under `.mv-heritage`. Use warm
paper (#f7f4ee), white surfaces (#fffefd), navy text (#253b54), copper actions (#98512f),
and sage success. Georgia is used for Scripture and editorial headings; Arial is used for
controls. Native selects reserve 40px on the right and inset their chevron 14px. Interactive
controls have at least 44px targets and visible focus. The appearance control persists only
in the browser.

The signed-in header centers links, menu labels and the appearance button on the same line.
The Community and Account summaries use 12px of padding above and below a 20px line.
Clicking outside either menu closes it and still activates the clicked control.
An inset underline marks the current page or section without moving its label.
On narrow screens, wrap whole controls so each menu label stays with its arrow.

Flash feedback uses `layouts/_heritage_flashes.html.erb` and `_heritage_flashes.scss`.
Notice/success messages use sage, error/alert messages use the design-system error tokens,
information uses blue, and warnings use copper. Use sentence case, 14px Arial, 16px padding,
4px corners, and responsive page gutters. Links retain copper underlines and keyboard focus;
message markup is sanitized while preserving existing link actions. Errors and warnings have
`role="alert"`; other notices have `role="status"`. Messages remain visible until navigation,
and all tones have dark-mode colors. The legacy presentation keeps its existing renderer.

Shared Rails authentication lives in `devise/shared/_heritage.html.erb`. Preserve Devise
routes, CSRF tokens, reset tokens, confirmation and referral fields. Never substitute
prototype success messages for server responses. Fields use visible labels, password-manager
autocomplete, and separate Show/Hide buttons. The existing validation policy remains authoritative.

Verse collection selection survives filtering, sorting and pagination; all matching is additive.
Columns use fixed declarations, including reserved sort indicators. Compact view retains access
to all metrics through All details. Bulk deletion confirms the full selected count. Pending means
paused and preserves review history. The live search retains its 200ms timing and handles stale
responses, composition, translation changes, failed lookup and confirmed addition.

Progress charts use existing JSON endpoints, a 1 year/All time selector and accessible data tables.
Review minutes are estimated daily requirements; consistency counts sessions in the preceding year.
Modern Memverse statistics uses the latest global daily snapshot for all three totals.
Signed-in members can select a trend, switch between the year ending on that date and
all recorded dates, inspect points with the arrow keys, or open the data table. Signed-out
visitors see the snapshot only. Rebuild the shared bundle with `npm run build:progress`.

The Heritage React reader reserves the exact width of each answer in the current reading
font, including punctuation. It draws the draft and accepted word on the same baseline.
Completing a word keeps the paragraph and viewport stationary, including when focus advances
to the rating scale. Classic uses the original inline inputs, the shared `word_width` probe
with an eight-pixel buffer, and the original scrolling and rating controls. Keep the mobile
viewport tag and Heritage assets specific to the responsive design so Classic continues to
fit its fixed-width layout on phones.
Passage review centers the heading over the continuous Scripture column. When the last blank in a verse is filled, its 1–5 scale appears in the right margin at the end of the verse.
The gap under the heading reserves space for the saving message, which appears after 300 ms. Rating buttons stay at full opacity while locked so the margin remains steady.
A saved score becomes a numbered circle. Reopening it edits the same review attempt for that day. Navigating to the next due verse centers its focused control. Reduce Motion makes that navigation immediate.
The passage reader and Learn retain the main menu above their exercise controls.
Passage review uses a centered heading and 25px Georgia Scripture with
1.78 line spacing (20px on mobile), and copper verse numbers and focus states. Upcoming
passages use keyboard-accessible buttons in a scrollable dropdown, above the reading area.
The picker lists and counts only other passages. After the final rating, Next passage
becomes Finish and save on the last passage. Awards retain original eligibility
and bronze/silver/gold finishes, using SVG medallions adapted from the approved canvas.

### Canvas coverage (December 30, 2026)

The Memverse canvas (project `462325534328770560`) includes the following implemented pages,
route states and design-system reference. The separate inline-scale
passage concept has no completed revision.
Canvas-only sample accounts, preview selectors, and simulated saves are replaced with Rails data
and existing server actions.

| Canvas design | Rails destination | Component / pinned revision |
| --- | --- | --- |
| Navy & copper · Landing | Signed-out `/` | 462396588447387648 / 488859400203800576 |
| Signed-in home · Review cards | Signed-in `/` | 476447666843291648 / 489265850096947200 |
| Dashboard · Heritage | `/users/:id` | 469887795507384320 / 488857060633620480 |
| Profile · Heritage settings (Modern) | `/update_profile` | 469886147158487040 / 489275252468232192 |
| Profile · Classic settings | `/update_profile` | 489188611485478912 / 489188611485478913 |
| Manage verses | `/manage_verses` | 469890787795161088 / 488857826744217600 |
| Memory verse detail · Heritage | `/memory_verse/:id` | 477309810883305472 / 488857844981051392 |
| Progress | `/progress` | 469897030748221440 / 488857851134095360 |
| Add verses | `/add_verse` | 469904081952063488 / 488857833685786624 |
| Practice · Heritage | `/drill_verse` | 488911549013041152 / 488911549013041153 |
| Learn · Fading cues | `/learn` | 488760960325136384 / 488861849668952064 |
| Passage review | `/review` | 462399451038912512 / 489278285008744448 |
| Sign in | `/users/sign_in` | 469907834654568448 / 488857588033785856 |
| Create account | `/users/sign_up` | 469907844456681472 / 488857596019744768 |
| Forgot password | `/users/password/new` | 469907849682780160 / 488857610695618560 |
| Reset password | `/users/password/edit` with reset token | 469907915847913472 / 488857617574277120 |
| Confirm email | `/users/confirmation/new` and confirmation feedback | 469907923246661632 / 488857601312956416 |
| Quick Start · Heritage | `/quick_start` | 488732433030725632 / 488857820737970176 |
| Account access and password | `/users/edit` | 469907928204333056 / 488856791661293568 |
| Blog · Index | `/blog/` | 469881757005647872 / 488858924511010816 |
| Blog · Article and comments | `/blog/:blog/:article` | 469881751557263360 / 488862690006151168 |
| Blog · Browse and search | `/blog/blog_search` | 469881764224053248 / 488862684561936384 |
| Blog · Category | Blog index with `category_id` | 469881937390104576 / 488862865126735872 |
| Blog · Tag | Blog index with `tag_name` | 469881942926577664 / 488862870885507072 |
| Blog · Older posts | Blog index with `page` | 469881948446273536 / 488862695794282496 |
| Reference test · Heritage (/test_ref) | /test_ref | 480248070030897152 / 488856673247698944 |
| Heritage · Help | /faq | 482262942486769664 / 488859406226829312 |
| Daily verse review · Heritage | /test_verse_quick | 488857569549492224 / 488857569549492225 |
| Chapter review · Heritage | /pre_chapter, /test_chapter | 488857649136410624 / 488857649136410625 |
| Community menu preview | Community menu | 480275779050151936 / 488858669811900416 |
| Live quiz · Modern schedule (Sea of Galilee) | `/live_quiz` between quizzes | 489212055287644160 / 489262847025627136 |
| Live quiz · 3 · Scoreboard rail | `/live_quiz` during a quiz and staging rehearsal | 480241551688216576 / 488859083164753920 |
| Heritage · Leaderboards | /leaderboard | 482262937013202944 / 488857865336004608 |
| Heritage · Try a review | /demo | 482262929031446528 / 488859413852069888 |
| Mission · Heritage | /mission | 488859471901233152 / 488859471901233153 |
| Memverse statistics · Heritage | /memverse_clock | 488859748742082560 / 489274106290774016 |
| Forum · Board directory | /forum | 480251564683051008 / 488862663519117312 |
| Forum · Topic and replies | Forum topic | 480252807396601856 / 488862670401966080 |
| Forum · Private topics | Private topics | 480253002507239424 / 488862675984584704 |
| Forum · Moderation queue | Forum moderation | 480253325518979072 / 488863079380160512 |
| Memverse · Design system | Shared tokens, controls, forms, and charts | 469884063197564928 / 488857857123553280 |

Both member profile designs use React in `app/javascript/profile`. Rebuild the checked-in bundle
with `npm run build:profile`. Modern places personal information and affiliations
side by side above a full-width application settings panel. At 900px and below
the panels stack in reading order. Account access and deletion sit below the save bar.

In member mode, the Classic and Modern cards use native
radio inputs. “Current” identifies the saved design until “Save changes” succeeds.
“Discard” restores all saved settings. A design-only save leaves profile fields and
practice data unchanged. Classic keeps its green masthead and tabs, with one light
preview above the form. “Try Modern” changes the design immediately and carries
unsaved edits into Modern for review. The edits are saved only on “Save changes”.
The Classic profile stylesheet and mobile viewport apply only to this member page.
When the rollout is disabled, the original Classic form still renders.

Sign-in and registration open with “Sign in.” and “Create a free account” respectively.
Both forms keep the title above the fields at every width. The wide sidebar shows
Memverse and Psalm 119:11. Password recovery and email confirmation
keep the email instructions. The reset form keeps the password requirements and the
assurance about saved progress. Account access and password shows pending email changes and
explains how to keep the current password.

The public landing page and signed-out account forms quote Psalm 119:11 in NIV.
Use Memverse’s NIV text (1984) for all signed-out passages, including Psalm 23:1
in the illustration and practice card. The practice card hides the reading instruction
when the exercise opens. A wrong word shows “Try again”. Only a typed match shows
“Correct” and the continuation link. Revealing the word gives no recall credit.
Popular verses and individual verse pages show NIV for guests in every layout. Signed-in
readers retain their translation choices.

The signed-in Today page shows two review cards, with the copper action on the first
card that has work due. A finished card shows only its zero count. The cards stack on phones.
Below them, the current streak counts consecutive completed review days through today or
yesterday. Collection progress is the number of memorized verses out of all verses in the
account, including pending verses.

`_heritage_landing.scss` adapts the public landing layout. `_heritage_canvas.scss` supplies the
Today cards and shared accents, with matching dark tokens. Primary actions retain copper fills
and accessible foregrounds. Blog search overrides the engine's legacy table with article results;
category, tag, and archive views share the journal layout and preserve their server filters.
Journal categories and tags use copper labels instead of the old image icons. Excerpts decode
HTML entities as plain text and remain escaped; journal search actions use the copper fill.
The account Dashboard at `/users/:id` uses the pinned Dashboard · Heritage composition.
Four award cards show the member’s earned finishes. Exploring an award or previewing a medal
finish is local to the page. The primary column stacks collection distribution and complete
chapters. Chapter status and reference search work together. The narrower rail shows level
and account details, with goals and community shortcuts on the owner’s dashboard. Below
700px the rail follows the chapters. Signed-in Today uses its separate review-card design.

### Memory verse detail

The verse detail page centers the translation, reference, and Scripture above links to adjacent
verses in the collection. Each adjacent-verse link occupies half the navigation row.
The reading card keeps a viewport-dependent height while its contents scroll. The review schedule
and tags each occupy an 18rem card with internal scrolling. They share a row on desktop and
stack on phones. Moving between adjacent verses retains the navigation row’s viewport position. Owners can pause or resume reviews and manage their personal tags. Pausing preserves
the interval and review history and displays the next test as unscheduled. Memverse tags link
to the tag collection and can be copied into personal tags. The two visible headings
identify each tag group. The section retains the accessible name Tags. Higher Ease
scores indicate easier recall.

### Add a verse

The Heritage Add Verse screen mounts the React source in `app/javascript/add_verse/`.
The search field accepts a reference or phrase and includes the translation selector.
During lookup, a small ring occupies the selector arrow’s space. It stays still when Reduce Motion is enabled.
Results scroll in a keyboard-accessible region below the field and result count.
Each row pairs the reference with a right-aligned, outlined copper Add verse button.
Scripture runs at full width underneath. The saved state occupies the same action slot.
Both Add Verse and Quick Start compare the saved translation with the selected one.
A reference counts once, including after a change of translation.

After editing the JSX, run `npm ci` and `npm run build:add-verse`, and commit the resulting
Sprockets bundle with the source. The staging asset build serves it locally.

### My verses

The Heritage My Verses page mounts React from `app/javascript/manage_verses/` using
escaped, server-rendered collection data. React owns filtering, sorting, pagination,
selection, and status/error-flag feedback. Selected IDs remain selected across pages
and filters and are submitted once each through the existing Rails forms, including
print and first-letter actions. A single selection offers View verse without a format menu.
Search includes hidden columns. Review status and text verification each show their
current value separately from the available action. Delete confirms the entire selection, including hidden rows.
A failed toggle requires a reload before another attempt because the server may have
saved the change even if the response was lost. The legacy ERB page remains available
when `MEMVERSE_HERITAGE=0`.

Rebuild and commit `vendor/assets/javascripts/heritage_manage_verses.js` with
`npm run build:manage-verses` after editing the React source. UI labels come from Rails
translations with English fallback for collection labels not yet translated.

### Progress

The Heritage Progress page mounts `app/javascript/progress/` with server-calculated
statistics and translated labels. React loads the existing chart endpoints with native
fetch, aborts requests on unmount, and offers independent retry controls. The memory
chart and its accessible table share the selected date range, including the first day
of the preceding year. Consistency shows the full history of annual review day counts.
Continue practicing appears only when active verses are due. Empty collections
offer Add a verse. The first rating can create history before a session ends.
The existing Highcharts renderer is isolated in a React lifecycle wrapper and is destroyed
and recreated when the range or Heritage theme changes. If chart rendering is unavailable,
the data table remains readable. Empty collections and accounts awaiting a first review
do not request chart history. The legacy Progress page remains available outside Heritage.

Run `npm run build:progress` and commit `vendor/assets/javascripts/heritage_progress_react.js`
with source changes. React replaces the previous `heritage_progress.js` behavior.

### Account dashboard

The owner sees My dashboard, one Edit profile link and one My verses link. The
primary action offers the first verse, the first review or passage review according
to the collection and review history. Other members see the member’s name and
membership year without the owner’s actions or goals. The Account menu retains
church, group and referral links.

Days with review activity counts daily progress reports, including partial days.
The Consistency and Referrer panels read their thresholds from the matching badge
quests. Consistency uses the past year of review activity. Referrer uses weighted
points. Changing the medal preview leaves the earned status unchanged. Completed
goals expand only when there are entries. Quest and level notices can appear together.

### Home Dashboard

The Heritage Today dashboard mounts `app/javascript/home_dashboard/`. Rails continues
to calculate due verse/reference counts, the review streak, and collection totals;
the view passes an escaped snapshot with localized labels and formatted numbers.
React preserves the existing review cards and summary layout. Verse review is primary
when verses are due; otherwise reference review becomes primary if references are due.
Completed cards are noninteractive sections. Empty collections have no progress meter.
The dashboard makes no additional requests and retains the existing onboarding redirect,
signed-out landing page, and legacy dashboard outside Heritage.

Run `npm run build:home-dashboard` and commit
`vendor/assets/javascripts/heritage_home_dashboard.js` with source changes.

### Daily Verse Review

The Heritage single-verse review page (`/test_verse_quick`) mounts
`app/javascript/daily_review/`. Rails still selects verses, calculates schedules,
and saves ratings and progress through the existing endpoints. React owns typed
answers, reveal and mnemonic controls, ratings, prior-verse context, and the upcoming
queue. It reuses `verseFeedback` in plain-text mode so punctuation, multilingual,
first-letter, and disabled-feedback behavior stays consistent with the legacy reader.
Verse text is rendered as text, including feedback; it is never inserted as HTML.

The next verse is selected before saving the current rating, and the screen advances
only after the save succeeds. Rating and skip actions are locked while a request is
pending. A failed next-verse lookup can be retried without submitting a rating; an
uncertain save requires reloading the review queue instead of resubmitting it.
Upcoming-list retries do not repeat ratings. Completion waits for the progress report
before navigating to Progress. The session count reflects ratings made on this page.

Shift + Plus + 1–5 rates a verse; V reveals it; P or H toggles prompts; > skips an
optional verse. Due verses cannot be skipped. All controls also work with ordinary
Tab and Enter navigation. The help panel is expanded for first-time reviewers.
The legacy page and its tour remain available outside Heritage.

Run `npm run build:daily-review` and commit
`vendor/assets/javascripts/heritage_daily_review.js` with source changes.

### Verse practice

The Heritage `/drill_verse` page keeps the previous verse, prompts and answer
in one reading column. Show verse temporarily replaces the live feedback.
Try again clears the attempt and hides the answer without advancing. Learn a verse
opens the separate four-step exercise.

The Rails form uses `verseFeedback` in plain-text mode. First-letter entry is
available when the verse has no prompts. Hiding prompts during an attempt keeps
full-word matching in effect. With feedback disabled, the page still confirms
a correct attempt without displaying the answer.

Upcoming verses previews up to 14 references, starting with the remaining
passage and then other practice candidates by interval. Next verse posts to
`/mark_drill` even with an incomplete attempt. It updates the practice date
without rating the verse or rescheduling review. Classic keeps its original form.

### Learn a Verse

The Heritage `/learn` page mounts `app/javascript/learn/` and opens at Read with
the member’s three most recently added verses in Learning status. A `verse` query
or an empty list opens the search view. Practice list and Add to practice list open a dialog
for finding saved verses by reference, passage or tag. Search uses the existing
authenticated endpoints, supports composition input, cancels stale requests and
shows seven results per page. Selecting a reference switches verses. Add queues
a verse without disturbing the current exercise. Current and Queued identify verses
already in the list. Add to collection opens the collection editor.

Learners can move between Read, Fill gaps, First letters and Recall. Fill gaps
hides roughly one word in five, favoring longer words spaced apart. Correct
words retain their width and baseline as focus advances. The hint button and
Down Arrow reveal an initial and then the word. Only words that needed help
repeat on the next attempt. First letters asks for the complete words.

Recall compares words in order, ignoring case and punctuation. It highlights
omissions and shows extra words in the learner’s attempt. A deferred verse
returns at Recall with an empty answer after the remaining queue. The list and
retries last only for the page session. Practice never saves ratings or changes
review schedules. Classic retains the original learning page.

Run `npm run build:learn` and commit `vendor/assets/javascripts/heritage_learn.js`
with source changes.

### Reference Test

The Heritage `/test_ref` page mounts `app/javascript/reference_test/`. Rails retains
question selection, due counts, the all-references versus passage-start preference,
and continued practice when no references are due. React reuses the existing
reference parser and score comparison: 10 points for an exact match, 5 for book and
chapter, 1 for the book, and 0 otherwise. The best score across the primary and
alternate references is used for identical verse text. Recall remains
`ceil(previous grade * 0.90 + question score)`.

Classic and Modern use the same single-verse parser for input feedback and scoring.
It accepts extra spaces, case-insensitive book abbreviations and compact references
such as `Jn3:16` and `1John 1:9`. Separate chapter and verse with a space (`john 3 16`),
colon, period, comma, `v` or `vs`. Chapters and ranges are not single-verse answers.

Submission locks the form and saves the reference schedule before saving the recall
grade, using the existing authenticated endpoints and Rails CSRF token. Only after
both saves succeed are the grade and history updated and the next question loaded.
Failed question loads can be retried independently; an uncertain save requires a
reload rather than repeating a write. The page supports Enter submission, book-name
suggestions, composition input, and an empty active-pool state. A compact speedometer
shows the saved recall percentage beside the due count and respects reduced motion.
The panel below it starts empty and lists this session’s saved answers newest first,
with the correct reference, submitted answer, and points earned. Both sections move
below the question on narrow screens. Verse text and prior answers are rendered as text. The legacy page remains available
outside Heritage.

Run `npm run build:reference-test` and commit
`vendor/assets/javascripts/heritage_reference_test.js` with source changes.

### Quick Start

The Heritage `/quick_start` page mounts `app/javascript/quick_start/`. React owns
translation selection, the 5/10/20-minute daily time choice, and starter verse
selection. Each preference is saved through its existing endpoint before advancing.
The translation catalog is shared with Add Verse, including other languages.

The short step labels are Translation, Daily practice time and Starter verses.
The active heading gives the full instruction. The five-verse prompt disappears
when the fifth verse is saved. An incomplete reference shows one hint on blur.
A saved verse keeps its card label and its screen reader announcement clears
when the reference changes.

The three numbered steps replace the setup summary. They sit beside the first two
forms and above the verse picker. On phones, the steps stack above each form and
long translation names wrap over the native selector. The canvas uses sample verses.
Rails loads the member’s translations, verses and saved preferences.

Popular suggestions and single-reference lookups use the selected translation.
Stale lookups are aborted and ignored; failed reads can be retried independently.
Missing verse text can be supplied through the existing create-and-add flow. Shared
Add Verse helpers retain server-side duplicate handling. Additions are counted only
after confirmation, by reference across translations, including existing saved
verses when returning to setup. Five distinct saved references reveal the existing
Start memorizing route. A failed add can be retried without counting it twice, and
a successfully created verse is retained for retrying an unsuccessful add.

The page uses native form controls, keyboard focus on step headings, status and
error messages, and escaped scripture text. The legacy wizard remains available
outside Heritage. Run `npm run build:quick-start` and commit
`vendor/assets/javascripts/heritage_quick_start.js` with source changes.

### Review and reference feedback

Daily and chapter reviews show a comparison once typing begins. Daily review
keeps the disabled-feedback notice and the keyboard guide. The chapter summary
shows one final count. The running reference score weights the prior grade at
90% and the latest answer at 10%. Show an alternate reference only when it
increased the score over the primary reference.

### Passage Review

The Heritage `/review` page mounts `app/javascript/passage_review/reader.jsx` and
renders Other passages and Settings and help below the main menu through a React portal.
Clicking outside Other passages closes the dropdown. Clicking its search field keeps it open.
In Other passages, each button fills the list width and its row grows with wrapped
references. On phones the dropdown aligns with the right edge of the review toolbar.
React owns passage selection, incomplete-passage requeueing, rating controls,
reading size and completion. The main menu owns the theme. The existing `VerseWords` and `PassageWord`
components preserve stable word widths, flexible matching, hints, composition
input, and focus without scrolling after a completed word. Margin ratings retain
the existing placement algorithm and recalculate when the reader resizes.

The reader uses the existing due-passage and authenticated verse endpoints, and
PATCHes ratings with the original day, attempt, and previous-quality receipt.
Only confirmed ratings advance focus. The NIV source notice appears in Settings
and help. The footer appears only after the last due verse is rated, with
“Passage reviewed.” and the next action. Duplicate submissions are locked.
Retries use the same receipt. Same-attempt conflicts
reconcile to the server's rating, while superseded attempts require a reload.
Completed passages leave the queue; unfinished passages move to its end when the
reader switches passages. Progress is saved before navigating to `/progress`,
with a separate retry if that save fails. Obsolete passage reads are aborted and
ignored. Verse text is rendered as text. The legacy reader remains outside Heritage.

Run `npm run build:passage-review` after reader changes. Shared word-renderer edits
also require `npm run build:passage-words` (and the Learn bundle when applicable).
Commit the generated bundles with their source changes.

### Chapter Review

The Heritage chapter picker (`/pre_chapter`) and reader (`/test_chapter`) mount
`app/javascript/chapter_review/index.jsx`. Rails supplies the signed-in user's
complete chapters and the selected chapter's ordered verses, including verse zero
where present. React owns typed answers, live feedback, show/hide controls,
confirmed rating advancement, accumulated chapter text, and completion.

The reader reuses `verseFeedback` in plain-text mode with first-letter typing
and feedback enabled, as on the legacy chapter page. Ratings use the existing
`mark_test_quick` schedule updates even for verses not due today. Early reviews
keep their existing due dates and intervals. Duplicate
submissions are locked, and an uncertain response requires reloading because
that endpoint is not idempotent. Completion stays on the page with the full
chapter visible. The legacy picker and reader remain outside Heritage.

Run `npm run build:chapter-review` and commit
`vendor/assets/javascripts/heritage_chapter_review.js` with source changes.

## Community forum

The Heritage forum mounts React at `/forum` through Thredded’s shared page partial.
The board directory, topic lists, conversations, editors, preferences, moderation
and error screens share the Heritage typography, responsive navigation and page layout.
Navigation and actions come from the mounted engine and its policies. Thredded owns
form submissions, recipient autocomplete, preview, quoting, pagination and read state.
React retains the original controls and sanitized post bodies when laying out a page.
Rebuild the committed Sprockets asset with `npm run build:forum` after changing
`app/javascript/forum/`.


## Color Palette

### Primary Colors

#### Grays (Modern with blue undertones)
- **gray-900**: `#1a1a1d` - Primary text, dark backgrounds
- **gray-800**: `#2d2d30` - Body text
- **gray-700**: `#48484a` - Secondary text
- **gray-600**: `#636366` - Tertiary text
- **gray-500**: `#6e6e73` - Muted text
- **gray-400**: `#a1a1a6` - Borders, dividers
- **gray-300**: `#b0b0b5` - Light borders
- **gray-200**: `#c7c7cc` - Background accents
- **gray-100**: `#f5f5f7` - Light backgrounds

#### Greens (Success, Growth, Achievement)
- **green-dark**: `#365314` - Dark accents
- **green-medium-dark**: `#4d7c0f` - Hover states
- **green-medium**: `#65a30d` - Active elements
- **green-primary**: `#84cc16` - Primary green (memorized verses)
- **green-light**: `#a3e635` - Highlights, badges

#### Reds (Warnings, Errors, Important)
- **red-dark**: `#993333` - Error states
- **red-primary**: `#983626` - Primary red
- **red-bright**: `#aa0101` - Alerts
- **red-orange**: `#b95c2e` - Warnings
- **red-light**: `#e17329` - Light warnings

#### Accent Colors
- **yellow-primary**: `#facc15` - Highlights, achievements
- **blue-primary**: `#3b82f6` - Links, interactive elements

### Background Colors
- **body-bg**: `#e5e5e7` - Main page background
- **white-box-bg**: `#ffffff` - Content containers

### Semantic Colors
- **success**: `$green-primary`
- **warning**: `$red-orange`
- **error**: `$red-bright`
- **info**: `$blue-primary`

## Typography

### Heritage

The staging stylesheet `_heritage_typography.scss` defines the shared type roles. Sizes below
are CSS pixels. Editorial page titles use 38px Georgia at widths of 760px and below.

| Role | Family | Size / line height |
| --- | --- | --- |
| Page title | Georgia | 48 / 56 |
| Section title | Georgia | 28 / 36 |
| Scripture | Georgia | 25 / 44 |
| Body | Arial | 16 / 28 |
| Control | Arial | 14 / 20 |
| Metadata | Arial | 12 / 18 |
| Eyebrow | Arial | 11 / 16 |

Authentication follows the design system’s compact form heading at 32px on desktop and 29px on
phones. Passage review respects the reader’s text-size setting. Collection tables, chart labels,
and numeric summaries use the sizes defined by their component patterns.

### Legacy font stack
```scss
font-family: 'Open Sans', Arial, Helvetica, sans-serif;
```

### Base Font Size
- **Body**: `0.8125em` (13px)
- **Line Height**: `1.5`

### Font Sizes (Tag Cloud Example)
- `.cloud1`: 80%
- `.cloud2-3`: 90%
- `.cloud4-5`: 100%
- `.cloud6`: 120%
- `.cloud7`: 140%

### Text Styling
- Links: `color: #1a1a1d`, no underline by default
- Links (hover): underline
- Visited links: maintain same color as unvisited

## CSS/SASS Conventions

### File Organization
```
app/assets/stylesheets/
├── application.scss     # Main manifest file
├── variables.scss       # Color and variable definitions
├── base.scss           # Base element styles
├── layout.scss         # Layout structure
├── mv_*.scss          # Feature-specific styles (mv_ prefix)
└── extras.scss        # Additional utilities
```

### Naming Convention
- **Feature files**: Prefix with `mv_` (e.g., `mv_home.scss`, `mv_users.scss`)
- **Engine styles**: Direct name (e.g., `thredded_voting.scss`)
- **Vendor styles**: Keep original names (e.g., `jquery.countdown.scss`)

### Class Naming Patterns

#### Semantic Classes
- **Container classes**: `.white-box-bg`, `.test-verse`, `.verse-test-area`
- **Component classes**: `.top-heading`, `.verse-ref`, `.verse-tl`
- **State classes**: `.visible`, `.focusField`, `.idleField`
- **Action classes**: `.submit`, `.toggle-hint`, `.add`

#### BEM-like Structure (where applicable)
```html
<div class="verse-test">
  <div class="verse-test-area">
    <div class="verse-test-buttons">
```

#### Table Classes
- `.tl` - Translation column
- `.ref` - Reference column
- `.txt` - Text column
- `.add` - Action column

## Component Naming

### Common Components
1. **Buttons**
   - `.submit` - Form submission buttons
   - `.test-button` - Testing interface buttons
   - `.info-button` - Information/help buttons
   - `.score-test-buttons` - Rating button containers

2. **Forms**
   - `.verseguess` - Verse input textarea
   - `#filter` - Search/filter inputs
   - `.focusField` / `.idleField` - Input states

3. **Containers** ⚠️
   - **`.white-box-bg`** - **REQUIRED**: Primary content container for ALL pages
     - Always use this as your main wrapper
     - Provides consistent styling across the application
     - Do not create custom containers with duplicate styling
   - `.mnemonic` - Mnemonic help boxes
   - `.feedback` - Feedback sections
   - `.tooltip` - Tooltip containers

4. **Navigation**
   - `.tool-tip-nav` - Navigation with tooltips
   - `#toggle-hint` - Collapsible hints

## Layout Patterns

### Standard Page Structure

**IMPORTANT**: Always use the `.white-box-bg` class as the main container for all content pages. This provides consistent padding, background, and styling across the application.

```html
<div class="white-box-bg">
  <div class="[feature-name]">
    <div class="top-heading">
      <h2>Page Title</h2>
    </div>
    <div class="[content-area]">
      <!-- Main content -->
    </div>
  </div>
</div>
```

#### Container Classes Usage:
- **`.white-box-bg`** - Primary container for ALL main content areas (forms, lists, dashboards, etc.)
  - Provides white background, proper padding, and consistent margins
  - Do NOT create custom container classes with similar styling
  - Located in base styles, available globally
- **`.white-box-with-margins`** - Legacy variant with additional margins (avoid in new code)

### Grid System
- Uses floats with classes like `.flt_rht` (float right)
- No formal grid framework currently implemented

## JavaScript/jQuery Conventions

### jQuery Usage
- **Version**: jQuery 1.12.4 (legacy, scheduled for modernization)
- **UI Library**: jQuery UI for interactions
- **No conflict mode**: Not currently enabled

### Common Patterns

#### AJAX Forms
```javascript
$('form').submit(function() {
  $.post(this.action, $(this).serialize(), null, "script");
  return false;
});
```

#### Event Delegation
```javascript
$(document).on('click', '.submit', function() {
  // Handle click
});
```

#### Filtering Pattern
```javascript
function filter(selector, query) {
  $(selector).each(function() {
    ($(this).text().search(new RegExp(query, "i")) < 0) 
      ? $(this).hide().removeClass('visible') 
      : $(this).show().addClass('visible');
  });
}
```

### Plugin Integration
- **MicroModal**: Modern modal dialogs
- **Best in Place**: In-line editing
- **PubNub**: Real-time features
- **JustGage**: Progress visualization

## Accessibility

### Current Standards
- Semantic HTML structure
- Form labels and associations
- Alt text for images
- Keyboard navigation support

### Areas for Improvement
- ARIA labels for dynamic content
- Screen reader announcements
- Focus management in SPAs
- Color contrast validation

## Responsive Design

### Breakpoints
Currently uses basic responsive patterns without formal breakpoints. Mobile support is achieved through:
- Flexible layouts
- Mobile-specific views where needed
- Responsive form elements

### Mobile Considerations
- Touch-friendly button sizes
- Simplified navigation for mobile
- Optimized verse testing interface

## Best Practices

### DO:
- Use semantic class names that describe content, not appearance
- Leverage SASS variables for colors and common values
- Maintain the `mv_` prefix for new feature styles
- Test in multiple browsers including mobile
- Keep specificity low (avoid deep nesting)

### DON'T:
- Use inline styles except when absolutely necessary
- Create global styles without proper scoping
- Use `!important` unless fixing third-party conflicts
- Mix presentation classes with JavaScript hooks
- Forget to update this guide when adding new patterns

## Migration Notes

As part of the modernization effort:
1. jQuery will be progressively replaced with vanilla JavaScript
2. CSS will migrate towards CSS Grid and Flexbox
3. A modern CSS framework (Tailwind/Bootstrap 5) is under consideration
4. Component-based styling will be introduced with the modern framework

---

*Last Updated: November 7, 2026*

### Live quiz

The Modern schedule pairs the next quiz time with the Sea of Galilee illustration.
On phones, the boat moves below the countdown. The weekly schedule converts both the
weekday and time to the visitor's time zone. The countdown and **Add to calendar**
use the next session supplied by Rails, including one-off quizzes. The calendar file
contains one event in UTC with the quiz duration and room link. Without a scheduled
start, show the quiz details and omit the countdown and download. **How to play**
opens the instructions without leaving the page.

The Heritage live room uses a navy timer and scoreboard rail, a central question column,
and a chat column. Reserve the Heritage serif for the page title. Inside the board, use the
Heritage sans serif with tabular numerals for the clock. Set the question at 20px and
answer text at 18px (18px and 17px on phones). Use regular weight for long Scripture
passages and answer choices. The question, rankings, and conversation scroll independently. A player's
rank, answer controls, and chat composer stay in reach during long questions and busy rounds.
On narrow screens the clock stays above the stacked panels. Question bullets distinguish
the active, graded, missed, and upcoming questions. The server grades each submission and
publishes the answer and the rankings separately.

On staging, signed-in reviewers can open the schedule's **Preview the quiz room** link
to rehearse with local sample events. The rehearsal uses the same React view and makes no
score or chat submissions to the live quiz.
