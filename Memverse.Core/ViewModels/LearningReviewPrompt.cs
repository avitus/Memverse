using MemverseApp.Core.Data;

namespace MemverseApp.Core.ViewModels;

sealed class LearningReviewPrompt
{
    private readonly (string Text, bool IsBlank)[] words;
    private readonly int firstBlank;
    private int nextBlank;
    private char? wrongInitial;

    private LearningReviewPrompt((string Text, bool IsBlank)[] words)
    {
        this.words = words;
        firstBlank = nextBlank = FindBlank(0);
    }

    public bool Complete => nextBlank == words.Length;
    public bool HasProgress => nextBlank != firstBlank || wrongInitial is not null;

    public static LearningReviewPrompt? Create(Memverse verse)
    {
        if (verse.Status != "Learning" || verse.TestInterval.Days < 1 || string.IsNullOrWhiteSpace(verse.Text))
            return null;

        var words = Feedback.Split(verse.Text).Select(word => word.Trim()).Where(word => word.Length > 0).ToArray();
        var percentage = Math.Min(100, 25 + 5 * verse.TestInterval.Days);
        var count = (int)Math.Round(words.Length * (double)percentage / 100, MidpointRounding.AwayFromZero);
        // Like the site, hide every occurrence of a selected word, not just the selected occurrence.
        var hiddenWords = words.Where(word => word.Any(char.IsLetterOrDigit))
            .OrderByDescending(word => word.Length).Take(count).ToHashSet(StringComparer.Ordinal);
        return hiddenWords.Count == 0 ? null :
            new LearningReviewPrompt(words.Select(word => (word, hiddenWords.Contains(word))).ToArray());
    }

    public bool TryInitial(string input)
    {
        var initial = input.FirstOrDefault(char.IsLetterOrDigit);
        if (initial == default || Complete)
            return false;

        if (Feedback.IsMatch(initial, Feedback.GetFirstLetter(words[nextBlank].Text)))
            RevealNextBlank();
        else
            wrongInitial = initial;
        return true;
    }

    public void RevealNextBlank()
    {
        nextBlank = FindBlank(nextBlank + 1);
        wrongInitial = null;
    }

    public int FindBlank(int start)
    {
        while (start < words.Length && !words[start].IsBlank)
            start++;
        return start;
    }

    public (IReadOnlyList<ReviewWord> Words, int NextIndex) GetFeedback((int NextIndex, string? Mistake)? spoken)
    {
        var (next, error) = spoken ?? (nextBlank, wrongInitial?.ToString());

        var result = new ReviewWord[words.Length];
        for (var index = 0; index < words.Length; index++)
        {
            var word = words[index];
            result[index] = word.IsBlank switch
            {
                false => new ReviewWord.Cue(word.Text),
                true when index < next => new Word(word.Text, MatchKind.Correct),
                _ => new ReviewWord.Blank(word.Text, index == next ? error : null)
            };
        }
        return (result, next);
    }
}
