using System.Text.RegularExpressions;
using MemverseApp.Core.Data;

namespace MemverseApp.Core.ViewModels;

sealed class Feedback
{
    private const string WhiteSpaceAndHyphens = @"(\s*[-—\s]+)";
    private const string NonWhiteSpace = @"\S+";
    private const string EndingWhiteSpaceWithHyphens = @"(\s*[-—]+\s*$)?";
    private const string NormalWordWithLeadingWhiteSpace =
        WhiteSpaceAndHyphens + "?" + NonWhiteSpace + EndingWhiteSpaceWithHyphens;
    private static readonly Regex WordPattern = new(
        "(" + NormalWordWithLeadingWhiteSpace + @")|\s+",
        RegexOptions.ExplicitCapture);

    public int VerseNumber { get; set; }
    public IReadOnlyList<Word> Words =>
        AllWords.Where(word => !string.IsNullOrWhiteSpace(word.Text)).ToList();
    public List<Word> AllWords { get; } = [];
    public bool Correct { get; private set; }

    public static string[] Split(string text) =>
        WordPattern.Matches(text).Cast<Match>().Select(match => match.Value).ToArray();

    public static Feedback ClassifyText(string text, string actualVerse)
    {
        var feedback = new Feedback();
        if (string.IsNullOrWhiteSpace(text))
            return feedback;

        var words = Split(text);
        var trimmedWords = words.Select(word => word.Trim()).ToArray();
        var actual = Split(actualVerse);

        if (trimmedWords.Length == 1 &&
            trimmedWords[0].Length >= 2 &&
            IsMatch(trimmedWords[0][0], GetFirstLetter(actual[0])) &&
            GetMatchKind(trimmedWords[0], actual[0]) == MatchKind.Error)
        {
            return ClassifyMnemonic(trimmedWords[0], actual, feedback);
        }

        for (var index = 0; index < words.Length; index++)
        {
            if (index >= actual.Length || string.IsNullOrWhiteSpace(words[index]))
            {
                feedback.AllWords.Add(new Word(words[index], MatchKind.Error));
                continue;
            }

            var matchKind = IsMnemonic(trimmedWords, actual, index)
                ? IsMatch(GetFirstLetter(trimmedWords[index]), GetFirstLetter(actual[index]))
                    ? MatchKind.Correct
                    : MatchKind.Error
                : GetMatchKind(trimmedWords[index], actual[index]);
            if (matchKind == MatchKind.Prefix && index != words.Length - 1)
                matchKind = MatchKind.Error;

            feedback.AllWords.Add(new Word(
                matchKind == MatchKind.Correct ? actual[index] : words[index],
                matchKind,
                words[index]));
        }

        return feedback.CheckCorrectness(actual.Length);
    }

    public static string RevealNextWord(string inputText, string actualText)
    {
        var words = ClassifyText(inputText, actualText).AllWords;
        var actual = Split(actualText);
        var next = words.TakeWhile(word => word.Kind == MatchKind.Correct).Count();
        var revealed = string.Concat(actual.Take(next + 1));
        return next >= actual.Length - 1 ? revealed :
            string.Join(" ", words.Skip(next + 1).Select(word => word.OriginalText.Trim()).Prepend(revealed));
    }

    private static bool IsMnemonic(IList<string> words, string[] actual, int index)
    {
        var isLastWord = index == words.Count - 1;
        var previousWordCouldBeMnemonic =
            CouldBeMnemonic(words, index - 1) &&
            (!isLastWord || actual[index - 1].Trim().Length != 1 ||
                CouldBeMnemonic(words, index - 2));
        return words.Count >= 2 &&
            CouldBeMnemonic(words, index) &&
            (previousWordCouldBeMnemonic || CouldBeMnemonic(words, index + 1));
    }

    private static bool CouldBeMnemonic(IList<string> words, int index) =>
        index >= 0 && index < words.Count && words[index].Length == 1;

    private Feedback CheckCorrectness(int count)
    {
        Correct = Words.Count == count &&
            Words.All(word => word.Kind == MatchKind.Correct);
        return this;
    }

    private static Feedback ClassifyMnemonic(
        string word,
        string[] actual,
        Feedback feedback)
    {
        for (var index = 0; index < word.Length; index++)
        {
            if (index >= actual.Length)
                feedback.AllWords.Add(new Word(word[index].ToString(), MatchKind.Error));
            else if (!IsMatch(word[index], GetFirstLetter(actual[index])))
                feedback.AllWords.Add(new Word(
                    " " + word[index] + "...", MatchKind.Error, word[index].ToString()));
            else
                feedback.AllWords.Add(new Word(
                    actual[index], MatchKind.Correct, word[index].ToString()));
        }
        return feedback.CheckCorrectness(actual.Length);
    }

    internal static char GetFirstLetter(string value) =>
        value.First(char.IsLetterOrDigit);

    internal static bool IsMatch(char left, char right) =>
        char.ToLowerInvariant(left) == char.ToLowerInvariant(right);

    private static MatchKind GetMatchKind(string word, string actual)
    {
        var i = 0;
        var j = 0;
        while (i < word.Length || j < actual.Length)
        {
            if (i < word.Length && !char.IsLetterOrDigit(word[i])) { i++; continue; }
            if (j < actual.Length && !char.IsLetterOrDigit(actual[j])) { j++; continue; }
            if (i == word.Length && j == actual.Length) return MatchKind.Correct;
            if (i == word.Length) return MatchKind.Prefix;
            if (j == actual.Length) return MatchKind.Error;
            if (!IsMatch(word[i++], actual[j++])) return MatchKind.Error;
        }
        return i == word.Length && j == actual.Length
            ? MatchKind.Correct
            : MatchKind.Error;
    }
}

sealed partial class ReviewVersesViewModel
{
    private readonly List<IReadOnlyList<Memverse>> sections;
    private readonly MemverseCollection allVerses;
    private readonly DateTime today;
    private readonly Action<IReadOnlyList<VerseReviewChange>> saveChanges;
    private readonly Dictionary<long, int> ratings = [];
    private LearningReviewPrompt? learningPrompt;
    private bool voiceRatingEnabled;

    private ReviewVersesViewModel(
        List<Memverse> verses,
        List<IReadOnlyList<Memverse>> sections,
        DateTime today,
        Action<IReadOnlyList<VerseReviewChange>> saveChanges)
    {
        allVerses = new MemverseCollection(verses);
        this.sections = sections;
        this.today = today.Date;
        this.saveChanges = saveChanges;
        voice = new VoiceReviewSession(ApplyVoiceInput);
        SelectVerse(0);
    }

    public IReadOnlyList<IReadOnlyList<Memverse>> Sections => sections;
    public IReadOnlyList<Memverse> CurrentSection => sections[SectionIndex];
    public Memverse CurrentVerse => CurrentSection[VerseIndex];
    public int SectionIndex { get; private set; }
    public int VerseIndex { get; private set; }
    public string InputText { get; private set; } = "";
    public Memverse? CorrectVerse { get; private set; }
    public bool IsCorrect => CorrectVerse == CurrentVerse;
    public bool CanRate => voiceRatingEnabled || !voice.Active && CorrectVerse is not null;
    public bool VoiceRatingsLocked => voice.Active && !voiceRatingEnabled;
    public bool UsesLearningPrompt => learningPrompt is not null;
    private bool IsLastVerse => VerseIndex == CurrentSection.Count - 1;
    private bool AllVersesRated => ratings.Count == CurrentSection.Count;
    private bool HasStartedCurrentVerse => learningPrompt?.HasProgress ??
        (!string.IsNullOrWhiteSpace(InputText) || GetVoiceFeedback(CurrentVerse) is { Count: > 0 });
    public IReadOnlyList<Memverse> RatingTargets
    {
        get
        {
            if (IsLastVerse && !AllVersesRated && ratings.ContainsKey(CurrentVerse.Id))
                return CurrentSection.Where(verse => !ratings.ContainsKey(verse.Id)).ToArray();
            if (HasVoiceInput && IsLastVerse && ratings.Count > 0)
                return [CurrentVerse];
            if (!HasVoiceInput && !IsCorrect && CorrectVerse is { } correctVerse)
                return [correctVerse];
            var previous = VerseIndex > 0 ? CurrentSection[VerseIndex - 1] : null;
            if (!voiceRatingEnabled && !IsCorrect && !HasStartedCurrentVerse &&
                previous is not null &&
                !ratings.ContainsKey(previous.Id))
                return [previous];
            return IsLastVerse && ratings.Count == 0 ? CurrentSection : [CurrentVerse];
        }
    }
    public string PassageReference =>
        CurrentSection[0].Reference + (CurrentSection.Count > 1 ? $"-{CurrentSection[^1].VerseNumber}" : "");
    public (IReadOnlyList<ReviewWord> Words, int NextIndex) CurrentFeedback
    {
        get
        {
            if (learningPrompt is { } prompt)
                return prompt.GetFeedback(voice.Active || voiceRatingEnabled ? voice.GetProgress(CurrentVerse) : null);

            return (GetSpokenWords(CurrentVerse) ?? Feedback.ClassifyText(InputText, CurrentVerse.Text!).Words
                .Select<Word, ReviewWord>(word => word).ToArray(), 0);
        }
    }

    public IReadOnlyList<ReviewWord>? GetSpokenWords(Memverse verse) =>
        GetVoiceFeedback(verse)?.Select<Word, ReviewWord>(word => word.Kind == MatchKind.Error
            ? new ReviewWord.SpokenMistake(word.Text) : word).ToArray();

    public Memverse? PreviousVerse => allVerses.GetPreviousVerse(CurrentVerse);

    public static ReviewVersesViewModel? Create(
        IEnumerable<Memverse> verses,
        int targetVersesPerDay,
        DateTime today,
        Action<IReadOnlyList<VerseReviewChange>> saveChanges,
        long? startingPassageId = null)
    {
        var source = verses.ToList();
        var sections = PassageLogic.SelectReviewSections(
            source, targetVersesPerDay, today, startingPassageId)
            .Select(passage => (IReadOnlyList<Memverse>)passage.Verses).ToList();
        return sections.Count == 0 ? null : new ReviewVersesViewModel(source, sections, today, saveChanges);
    }

    public void UpdateInput(string value)
    {
        if (learningPrompt is { } prompt)
        {
            if (IsCorrect || !prompt.TryInitial(value))
                return;
        }
        else
            InputText = value;

        voice.RemoveFeedback(CurrentVerse.Id);
        UpdateFeedback();
    }

    public void UseHint()
    {
        if (IsCorrect || voiceRatingEnabled ||
            (voice.Active ? !voice.CanRevealWord(CurrentVerse) : learningPrompt?.Complete == true))
            return;

        if (voice.Active)
        {
            RevealVoiceHint();
            return;
        }

        voice.RemoveFeedback(CurrentVerse.Id);
        if (learningPrompt is { } prompt)
            prompt.RevealNextBlank();
        else
            InputText = Feedback.RevealNextWord(InputText, CurrentVerse.Text!);
        UpdateFeedback();
    }

    private void UpdateFeedback()
    {
        voiceRatingEnabled = false;
        if (learningPrompt?.Complete ?? Feedback.ClassifyText(InputText, CurrentVerse.Text!).Correct)
        {
            var verse = CurrentVerse;
            var saveProgress = verse.LastTest != today;
            verse.LastTest = today;
            if (!IsLastVerse)
                SelectVerse(VerseIndex + 1);
            CorrectVerse = verse;
            if (saveProgress)
                saveChanges([new VerseReviewChange(verse)]);
        }
        else
            CorrectVerse = null;
    }

    public int? GetRating(Memverse verse) =>
        ratings.TryGetValue(verse.Id, out var rating) ? rating : null;

    public void ToggleRating(Memverse verse, int rating)
    {
        if (VoiceRatingsLocked)
            return;

        if (GetRating(verse) == rating)
            ratings.Remove(verse.Id);
        else
            ratings[verse.Id] = rating;
    }

    public bool Rate(int rating)
    {
        if (VoiceRatingsLocked)
            return true;

        var targets = RatingTargets;
        foreach (var verse in targets)
        {
            ratings[verse.Id] = rating;
            verse.LastTest = today;
            if (!IsLastVerse && verse.Id == CurrentVerse.Id)
                SelectVerse(VerseIndex + 1);
        }

        if (!IsCorrect)
            CorrectVerse = null;
        if (!AllVersesRated)
        {
            saveChanges(targets.Select(verse => new VerseReviewChange(verse)).ToArray());
            return true;
        }

        var changes = CurrentSection.Select(verse => new VerseReviewChange(verse, ratings[verse.Id])).ToArray();

        StopVoiceInput();
        voiceRatingEnabled = false;
        var hasMoreReview = SectionIndex < sections.Count - 1;
        if (hasMoreReview)
        {
            SectionIndex++;
            ratings.Clear();
            voice.ClearFeedback();
            SelectVerse(0);
        }
        saveChanges(changes);
        return hasMoreReview;
    }

    private int NextReviewIndex(int verseIndex)
    {
        while (verseIndex < CurrentSection.Count - 1 && CurrentSection[verseIndex].LastTest?.Date == today)
            verseIndex++;
        return verseIndex;
    }

    private void SelectVerse(int verseIndex)
    {
        VerseIndex = NextReviewIndex(verseIndex);
        learningPrompt = LearningReviewPrompt.Create(CurrentVerse);
        CorrectVerse = null;
        InputText = "";
    }
}

enum MatchKind
{
    Error,
    Prefix,
    Correct
}

readonly struct Word
{
    public readonly string Text;
    public readonly MatchKind Kind;
    public readonly string OriginalText;

    public Word(string text, MatchKind kind, string? originalText = null)
    {
        Text = text;
        Kind = kind;
        OriginalText = originalText ?? text;
    }
}

union ReviewWord(Word, ReviewWord.Cue, ReviewWord.Blank, ReviewWord.SpokenMistake)
{
    public sealed record Cue(string Text);
    public sealed record Blank(string Text, string? Mistake = null);
    public sealed record SpokenMistake(string Text);
}
