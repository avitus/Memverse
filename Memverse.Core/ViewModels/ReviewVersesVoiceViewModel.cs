using MemverseApp.Core.Data;

namespace MemverseApp.Core.ViewModels;

readonly record struct VoiceTranscript(string Text)
{
    public AcceptedSpeech AcceptThrough(TranscriptPosition end) => new(Text.AsMemory(0, end.Offset));
}

readonly record struct AcceptedSpeech(ReadOnlyMemory<char> Text);
readonly record struct TranscriptPosition(int Offset);
readonly record struct VerseText(string Text);

static class VoiceFeedback
{
    internal enum WordMode { Speech, Phrase }

    internal readonly ref struct WordSlice(ReadOnlySpan<char> text, Range range)
    {
        public ReadOnlySpan<char> Text { get; } = text;
        public Range Range { get; } = range;
    }

    internal ref struct WordReader(ReadOnlySpan<char> source, WordMode mode = WordMode.Speech, int start = 0)
    {
        private readonly ReadOnlySpan<char> text = source;
        public int Position { get; private set; } = start;
        public readonly bool AtEnd => Position >= text.Length;

        public bool TryRead(out WordSlice word)
        {
            while (!AtEnd)
            {
                var begin = Position;
                while (!AtEnd && IsSeparator(text[Position]))
                    Position++;
                if (AtEnd)
                    break;
                if (mode == WordMode.Phrase)
                    begin = Position;
                while (!AtEnd && !IsSeparator(text[Position]))
                    Position++;
                var end = Position;
                if (mode == WordMode.Phrase)
                {
                    while (begin < end && char.IsPunctuation(text[begin]))
                        begin++;
                    while (begin < end && char.IsPunctuation(text[end - 1]))
                        end--;
                }
                if (begin < end)
                {
                    var range = begin..end;
                    word = new(text[range], range);
                    return true;
                }
            }
            word = default;
            return false;
        }

        private readonly bool IsSeparator(char character) =>
            char.IsWhiteSpace(character) || mode == WordMode.Phrase && character is '-' or '\u2010' or '\u2011';
    }

    private static readonly Dictionary<string, string> Homophones = new[]
    {
        "there their theyre", "through threw thru", "know no", "hear here",
        "peace piece", "soul sole", "son sun", "whole hole", "holy wholly",
        "altar alter", "prophet profit", "reign rain rein", "pray prey",
        "right write rite", "way weigh", "one won", "see sea", "him hymn",
        "heal heel", "night knight", "born borne", "die dye", "great grate",
        "flee flea", "raised razed", "hour our", "knot not", "be bee",
        "by buy bye", "for four fore", "to too two", "in an on and inn", "i eye",
        "we wee", "meat meet", "read reed", "lead led", "would wood",
        "which witch", "where wear ware"
    }.SelectMany(group => group.Split(' ').Select(word => (word, group)))
        .ToDictionary(pair => pair.word, pair => pair.group, StringComparer.OrdinalIgnoreCase);

    public static IEnumerable<GrammarPhrase> Vocabulary(IEnumerable<VerseText> verses) => verses
        .Select(GrammarPhrase.NormalizePhrase)
        .OfType<GrammarPhrase>()
        .Distinct();

    public sealed record GrammarPhrase
    {
        private GrammarPhrase(string text) => Text = text;

        public string Text { get; }

        public static GrammarPhrase? NormalizePhrase(VerseText verse)
        {
            var reader = new WordReader(verse.Text, WordMode.Phrase);
            if (!reader.TryRead(out var first))
                return null;

            var words = new List<string> { first.Text.ToString() };
            while (reader.TryRead(out var word))
                words.Add(word.Text.ToString());
            return new GrammarPhrase(string.Join(" ", words).ToLowerInvariant().Replace('\u2018', '\'').Replace('\u2019', '\''));
        }
    }

    private static ReadOnlySpan<char> Key(ReadOnlySpan<char> word)
    {
        while (!word.IsEmpty && !char.IsLetterOrDigit(word[0]))
            word = word[1..];
        while (!word.IsEmpty && !char.IsLetterOrDigit(word[^1]))
            word = word[..^1];
        var length = 0;
        foreach (var character in word)
            if (char.IsLetterOrDigit(character))
                length++;
        return length == word.Length ? word : string.Create(length, word, static (key, source) =>
        {
            var index = 0;
            foreach (var character in source)
                if (char.IsLetterOrDigit(character))
                    key[index++] = character;
        });
    }

    private static ReadOnlySpan<char> MatchKey(ReadOnlySpan<char> key) =>
        Homophones.GetAlternateLookup<ReadOnlySpan<char>>().TryGetValue(key, out var group) ? group : key;

    public readonly struct ExpectedWord
    {
        private readonly string key;
        private readonly string[]? parts;

        public ExpectedWord(string text)
        {
            Text = text;
            key = MatchKey(Key(text)).ToString();
            parts = null;
            if (text.AsSpan().IndexOfAny('-', '\u2010', '\u2011') < 0)
                return;

            var keys = new List<string>();
            var reader = new WordReader(text, WordMode.Phrase);
            while (reader.TryRead(out var part))
                keys.Add(Key(part.Text).ToString());
            if (keys.Count > 1)
                parts = keys.ToArray();
        }

        public string Text { get; }

        internal bool TryMatch(scoped WordSlice spokenWord, ref WordReader reader)
        {
            var spokenKey = Key(spokenWord.Text);
            if (MatchKey(spokenKey).Equals(key, StringComparison.OrdinalIgnoreCase))
                return true;
            if (parts is null || !spokenKey.Equals(parts[0], StringComparison.OrdinalIgnoreCase))
                return false;

            var lookahead = reader;
            foreach (var part in parts.AsSpan(1))
            {
                if (!lookahead.TryRead(out var spoken) || !Key(spoken.Text).Equals(part, StringComparison.OrdinalIgnoreCase))
                    return false;
            }
            reader = lookahead;
            return true;
        }
    }

    public static ExpectedWord[] PrepareWords(VerseText verse) => Feedback.Split(verse.Text)
        .Where(word => !string.IsNullOrWhiteSpace(word))
        .Select(word => new ExpectedWord(word))
        .ToArray();

    private static bool TryMatchCompound(scoped ReadOnlySpan<char> expected, ref WordReader reader)
    {
        if (expected.IndexOfAny('-', '\u2010', '\u2011') < 0)
            return false;
        var parts = new WordReader(expected, WordMode.Phrase);
        var lookahead = reader;
        var count = 0;
        while (parts.TryRead(out var part))
        {
            if (!lookahead.TryRead(out var word) || !Key(word.Text).Equals(Key(part.Text), StringComparison.OrdinalIgnoreCase))
                return false;
            count++;
        }
        if (count < 2)
            return false;
        reader = lookahead;
        return true;
    }

    public static TranscriptPosition AfterAcceptedSpeech(VoiceTranscript transcript, AcceptedSpeech previousSpeech)
    {
        var text = transcript.Text.AsSpan();
        var accepted = previousSpeech.Text.Span;
        var end = accepted.Length;
        if (end == 0 || text.StartsWith(accepted, StringComparison.Ordinal) &&
            (end == text.Length || char.IsWhiteSpace(text[end])))
            return new(end);

        var previous = new WordReader(accepted);
        var current = new WordReader(text);
        while (!current.AtEnd)
        {
            var next = previous;
            if (!next.TryRead(out var expected))
                break;

            var key = MatchKey(Key(expected.Text));
            var probe = current;
            var matched = false;
            while (!probe.AtEnd)
            {
                var before = probe;
                if (!probe.TryRead(out var spoken))
                    break;
                if (!MatchKey(Key(spoken.Text)).Equals(key, StringComparison.OrdinalIgnoreCase))
                {
                    if (TryMatchCompound(expected.Text, ref before))
                        probe = before;
                    else
                    {
                        // A revision may rejoin already-used speech into a written compound.
                        var rejoined = previous;
                        if (!TryMatchCompound(spoken.Text, ref rejoined))
                            continue;
                        next = rejoined;
                    }
                }
                matched = true;
                break;
            }
            if (!matched)
                break;
            previous = next;
            current = probe;
        }
        // With no anchor, skip the remaining old word count rather than replaying it.
        while (!current.AtEnd && previous.TryRead(out _))
            current.TryRead(out _);
        return new(current.Position);
    }

    public static (TranscriptPosition End, int Matched, bool Held) Scan(VoiceTranscript transcript, TranscriptPosition start,
        ReadOnlySpan<ExpectedWord> expected, List<Word> feedback, bool holdLast = false)
    {
        var input = transcript.Text.AsSpan().TrimEnd();
        var reader = new WordReader(input, start: start.Offset);
        var (consumed, matched) = (start, 0);
        ReadOnlySpan<char> error = default;
        var held = false;
        while (matched < expected.Length && reader.TryRead(out var spoken))
        {
            var word = expected[matched];
            var correct = word.TryMatch(spoken, ref reader);
            if (holdLast && reader.AtEnd && (!correct || matched + 1 < expected.Length))
            {
                held = true;
                break;
            }
            if (!correct)
            {
                error = spoken.Text;
                continue;
            }
            error = default;
            feedback.Add(new Word(word.Text, MatchKind.Correct, input[spoken.Range.Start..reader.Position].ToString()));
            consumed = new(reader.Position);
            matched++;
        }
        if (!error.IsEmpty)
            feedback.Add(new Word(error.ToString(), MatchKind.Error));
        return (consumed, matched, held);
    }
}

delegate (TranscriptPosition End, bool Held) ApplySpeech(VoiceTranscript transcript, TranscriptPosition start, bool holdTail);

sealed class VoiceReviewSession(ApplySpeech apply)
{
    // A tail without a ticket is a settled partial, not a scheduled update.
    private readonly record struct Tail(VoiceTranscript Transcript, bool Final, object? Ticket);
    private readonly record struct Recognition(bool Active, AcceptedSpeech Accepted = default, Tail? Tail = null);
    private readonly record struct ExpectedVerse(VerseText Text, VoiceFeedback.ExpectedWord[] Words);

    private readonly Dictionary<long, List<Word>> feedbackByVerse = [];
    private Recognition recognition;
    private ExpectedVerse expected = new(default, []);

    public Func<TimeSpan, Task> Delay { get; set; } = Task.Delay;
    public bool Active => recognition.Active;
    public bool HasFeedback => feedbackByVerse.Count > 0;
    public IReadOnlyList<Word>? GetFeedback(long verseId) => feedbackByVerse.GetValueOrDefault(verseId);
    public void RemoveFeedback(long verseId) => feedbackByVerse.Remove(verseId);
    public void ClearFeedback() => feedbackByVerse.Clear();

    private VoiceFeedback.ExpectedWord[] ExpectedVoiceWords(Memverse verse)
    {
        var text = new VerseText(verse.Text!);
        if (expected.Text != text)
            expected = new(text, VoiceFeedback.PrepareWords(text));
        return expected.Words;
    }

    private static int AcceptedCount(IReadOnlyList<Word> words) =>
        words.Count - (words.Count > 0 && words[^1].Kind == MatchKind.Error ? 1 : 0);

    public string? NextWord(Memverse verse)
    {
        var words = ExpectedVoiceWords(verse);
        var index = AcceptedCount(GetFeedback(verse.Id) ?? []);
        return index < words.Length ? words[index].Text : null;
    }

    public bool AcceptHint(Memverse verse, bool revealRest)
    {
        var words = ExpectedVoiceWords(verse);
        var feedback = PrepareFeedback(verse);
        var end = revealRest ? words.Length : feedback.Count + 1;
        for (var index = feedback.Count; index < end; index++)
            feedback.Add(new Word(words[index].Text, MatchKind.Correct));

        // Ignore speech received before the hint when matching the next word.
        if (recognition.Tail is { } tail)
            recognition = tail.Final ? new(Active: true) : recognition with
            {
                Accepted = tail.Transcript.AcceptThrough(new(tail.Transcript.Text.AsSpan().TrimEnd().Length)),
                Tail = tail with { Ticket = null }
            };

        return feedback.Count == words.Length;
    }

    public void Start() => recognition = new(Active: true);
    public void Stop() => recognition = default;

    // Returns true only when delayed feedback is applied.
    public async Task<bool> ReceiveAsync(VoiceTranscript transcript, bool final)
    {
        if (!Active)
            return false;
        switch (recognition.Tail)
        {
            case { Final: true } closing:
                Settle(closing);
                break;
            case { } tail when tail.Transcript == transcript:
                if (final)
                    recognition = tail.Ticket is null ? new(Active: true)
                        : recognition with { Tail = tail with { Final = true } };
                return false;
        }

        if (!Apply(transcript, holdTail: true))
        {
            recognition = final ? new(Active: true) : recognition with { Tail = null };
            return false;
        }

        var ticket = new object();
        recognition = recognition with { Tail = new(transcript, final, ticket) };
        await Delay(TimeSpan.FromMilliseconds(250));
        if (recognition.Tail is not { } pending || pending.Ticket != ticket)
            return false;
        Settle(pending);
        return true;
    }

    private void Settle(Tail tail)
    {
        Apply(tail.Transcript, holdTail: false);
        recognition = tail.Final ? new(Active: true) : recognition with { Tail = tail with { Ticket = null } };
    }

    private bool Apply(VoiceTranscript transcript, bool holdTail)
    {
        var start = VoiceFeedback.AfterAcceptedSpeech(transcript, recognition.Accepted);
        var (end, held) = apply(transcript, start, holdTail);
        if (end.Offset > start.Offset)
            recognition = recognition with { Accepted = transcript.AcceptThrough(end) };
        return held;
    }

    public (TranscriptPosition End, bool Progressed, bool Held, bool Complete) MatchVerse(
        Memverse verse, VoiceTranscript transcript, TranscriptPosition start, bool holdLast)
    {
        var feedback = PrepareFeedback(verse);
        var expected = ExpectedVoiceWords(verse).AsSpan(feedback.Count);
        var (end, matched, held) = VoiceFeedback.Scan(transcript, start, expected, feedback, holdLast);
        return (end, matched > 0, held, matched == expected.Length);
    }

    private List<Word> PrepareFeedback(Memverse verse)
    {
        if (!feedbackByVerse.TryGetValue(verse.Id, out var feedback))
            feedbackByVerse[verse.Id] = feedback = [];
        var accepted = AcceptedCount(feedback);
        if (accepted < feedback.Count)
            feedback.RemoveAt(accepted);
        return feedback;
    }
}

sealed partial class ReviewVersesViewModel
{
    private readonly VoiceReviewSession voice;

    internal Func<TimeSpan, Task> VoiceDelay
    {
        get => voice.Delay;
        set => voice.Delay = value;
    }

    public bool HasVoiceInput => voice.HasFeedback;
    public string[] VoiceVocabulary => VoiceFeedback.Vocabulary(CurrentSection.Select(verse => new VerseText(verse.Text!)))
        .Select(phrase => phrase.Text).ToArray();
    public IReadOnlyList<Word>? GetVoiceFeedback(Memverse verse) => voice.GetFeedback(verse.Id);
    public void StartVoiceInput() => voice.Start();
    public void StopVoiceInput() => voice.Stop();
    public Task<bool> ReceiveVoiceInputAsync(string text, bool isFinal = false) => voice.ReceiveAsync(new(text), isFinal);

    public string? VoiceHint
    {
        get
        {
            if (!voice.Active || HintLevel != 1 || voice.NextWord(CurrentVerse) is not { } word)
                return null;
            var first = word.FirstOrDefault(char.IsLetterOrDigit);
            return first == default ? null : first.ToString();
        }
    }

    private void UseVoiceHint()
    {
        if (voice.NextWord(CurrentVerse) is null)
            return;
        if (++HintLevel == 1)
            return;

        var complete = voice.AcceptHint(CurrentVerse, revealRest: HintLevel >= 3);
        UpdateVoiceProgress(complete ? AfterVoiceVerse(VerseIndex) : VerseIndex, resetHint: complete);
    }

    private (TranscriptPosition End, bool Held) ApplyVoiceInput(VoiceTranscript transcript, TranscriptPosition start, bool holdTail)
    {
        var verseIndex = VerseIndex;
        var end = start;
        bool held, progressed = false;
        while (true)
        {
            var (next, advanced, tailHeld, complete) =
                voice.MatchVerse(CurrentSection[verseIndex], transcript, end, holdTail);
            end = next;
            held = tailHeld;
            progressed |= advanced;
            if (!complete)
                break;
            var nextVerse = AfterVoiceVerse(verseIndex);
            if (nextVerse == verseIndex)
                break;
            verseIndex = nextVerse;
        }
        UpdateVoiceProgress(verseIndex, resetHint: progressed);
        return (end, held);
    }

    private int AfterVoiceVerse(int verseIndex)
    {
        if (verseIndex < CurrentSection.Count - 1)
            return NextReviewIndex(verseIndex + 1);
        voiceRatingEnabled = true;
        return verseIndex;
    }

    private void UpdateVoiceProgress(int verseIndex, bool resetHint)
    {
        if (verseIndex > VerseIndex)
            SelectVerse(verseIndex);
        else if (resetHint)
            HintLevel = 0;
        InputText = string.Join(" ", (GetVoiceFeedback(CurrentVerse) ?? []).Select(word => word.OriginalText.Trim()));
    }
}
