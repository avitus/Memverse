require 'rails_helper'

RSpec.describe 'Passage review word layout', type: :feature, js: true do
  around do |example|
    previous = ENV['MEMVERSE_HERITAGE']
    ENV['MEMVERSE_HERITAGE'] = '0'
    example.run
  ensure
    ENV['MEMVERSE_HERITAGE'] = previous
  end

  it 'keeps Classic inline blanks, the eight-pixel buffer and the original rating controls' do
    mv = FactoryBot.create(:memverse)
    login_as(mv.user, scope: :user)
    visit passage_review_path
    words = find('.due-mv .full-text')
    blanks = words.all(':scope > input.blank-word', minimum: 2)
    expect(words).to have_no_css('.passage-word')
    blanks.each do |blank|
      buffer = blank.evaluate_script('parseFloat(this.style.width) - word_width(this.name)')
      expect(buffer).to be_within(0.05).of(8)
    end
    expect(page).to have_css('body > #word_width', visible: :hidden)
    next_word = blanks[1][:name]
    blanks.first.send_keys(blanks.first[:name].sub(/\W+\z/, ''))
    expect(blanks.first[:name]).to eq(next_word)
    expect(page).to have_css('.passage-rating .submit', count: 5)
  end

  it 'keeps Heritage blanks as wide as their answers and preserves word spacing through completion' do
    ENV['MEMVERSE_HERITAGE'] = '1'
    user = FactoryBot.create(:user, confirmed_at: Time.current)
    text = 'Willingly I will sing of lovingkindnesses, and the wilderness for us.'
    verse = FactoryBot.create(:verse, book: 'Psalms', chapter: 1, versenum: 1, text: text)
    FactoryBot.create(:memverse, user: user, verse: verse)
    login_as(user, scope: :user)
    visit passage_review_path

    words = find('.heritage-review-verse .full-text > span')
    expect(words).to have_css('input.blank-word', minimum: 3)
    # Make the text wrap and exercise a fractional font size after the blanks exist.
    words.execute_script("this.style.cssText = 'display: block; width: 136px; font-size: 23.5px'")
    verse_end = <<~JS
      (() => {
        const range = document.createRange();
        range.setStart(this.lastChild, this.lastChild.length - 3);
        range.setEnd(this.lastChild, this.lastChild.length);
        const rect = range.getBoundingClientRect();
        const verse = this.getBoundingClientRect();
        return [rect.left - verse.left, rect.top - verse.top];
      })()
    JS
    original_end = words.evaluate_script(verse_end)
    # Readers can select any blank. Start in the middle and then return to the first.
    blank = words.all('input.blank-word')[1]
    while blank
      word = blank[:name]
      width = blank.evaluate_script('this.getBoundingClientRect().width')
      rendered, available = blank.evaluate_script(<<~JS)
        (function (parent, answer) {
          const probe = document.createElement('span');
          probe.style.position = 'absolute';
          probe.textContent = answer;
          parent.appendChild(probe);
          const width = probe.getBoundingClientRect().width;
          probe.remove();
          return [width, parent.getBoundingClientRect().width];
        })(this.closest('.full-text > span'), this.name)
      JS
      expect(width).to be_within(0.1).of([rendered, available].min)
      blank.send_keys(word.sub(/\W+\z/, ''))
      expect(words.evaluate_script(verse_end)).to eq(original_end)
      blank = words.all('input.blank-word', minimum: 0, wait: 0).first
    end
    expect(words.evaluate_script('this.textContent')).to eq(text)
  end
end
