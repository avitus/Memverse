module LiveQuizHelper
  def quiz_duration(minutes, seconds)
    parts = []
    parts << pluralize(minutes, 'minute') if minutes.positive?
    parts << pluralize(seconds, 'second') if seconds.positive?
    parts.join(' ')
  end

  def quiz_calendar_uri(quiz, starts_at, duration)
    format = '%Y%m%dT%H%M%SZ'
    start = starts_at.getutc.strftime(format)
    title = quiz.name.to_s.squish.gsub(/[\\,;]/) { |char| "\\#{char}" }
    lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Memverse//Live quiz//EN', 'BEGIN:VEVENT',
      "UID:quiz-#{quiz.id}-#{start}@memverse.com",
      "DTSTAMP:#{Time.current.utc.strftime(format)}",
      "DTSTART:#{start}",
      "DTEND:#{(starts_at + duration).getutc.strftime(format)}",
      "SUMMARY:Memverse - #{title}",
      "URL:#{url_for(controller: 'live_quiz', action: 'live_quiz', quiz: quiz.id, only_path: false)}",
      'END:VEVENT', 'END:VCALENDAR'
    ]
    # Fold calendar lines at 75 octets without splitting a UTF-8 character.
    calendar = lines.map do |line|
      chunks = [String.new]
      line.each_char do |char|
        chunks << +' ' if chunks.last.bytesize + char.bytesize > 75
        chunks.last << char
      end
      chunks.join("\r\n")
    end.join("\r\n")
    "data:text/calendar;charset=utf-8;base64,#{Base64.strict_encode64(calendar + "\r\n")}"
  end
end
