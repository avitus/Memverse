using System.Text.Json;
using MemverseApp.Core.Data;

namespace MemverseApp.Core.ViewModels;

class AddVerseViewModel(string translation, IEnumerable<Memverse> existingVerses, IOnlineOperations online)
{
    private readonly List<Memverse> existing = existingVerses.ToList();

    public AddVerseStage Stage { get; private set; } = AddVerseStage.ChooseBook;
    public IReadOnlyList<Book> Books => Bible.Books;
    public Book? SelectedBook { get; private set; }
    public int? SelectedChapter { get; private set; }
    public IEnumerable<int> Chapters => Enumerable.Range(1, SelectedBook!.ChapterEndings.Length);
    public List<Verse>? Verses { get; private set; }
    public bool CanChooseChapter => SelectedBook is not null;
    public bool CanAddSelectedVerses => SelectedIds.Count > 0;
    public bool SelectAllEnabled => Verses?.Count > 0;
    public bool HasMissingVerses { get; private set; }

    public void ChooseBook()
    {
        SelectedBook = null;
        SelectedChapter = null;
        ClearChapter();
        Stage = AddVerseStage.ChooseBook;
    }

    public Task SelectBookAsync(Book book)
    {
        SelectedBook = book;
        if (book.ChapterEndings.Length == 1)
            return SelectChapterAsync(1);
        ChooseChapter();
        return Task.CompletedTask;
    }

    public void ChooseChapter()
    {
        if (SelectedBook!.ChapterEndings.Length == 1)
            return;
        ClearChapter();
        SelectedChapter = null;
        Stage = AddVerseStage.ChooseChapter;
    }

    public async Task SelectChapterAsync(int chapter)
    {
        var book = SelectedBook!;
        SelectedChapter = chapter;
        Stage = AddVerseStage.ChooseVerses;
        Busy = true;
        Error = null;
        ClearChapter();
        try
        {
            Verses = (await online.GetChapterAsync(translation, book.Name, chapter)).ToList();
            HasMissingVerses = Verses.Count < book.ChapterEndings[chapter - 1];
            if (Verses.Count == 0)
                Error = "No verses were returned for this chapter and translation.";
        }
        catch (Exception exception) when (
            exception is HttpRequestException or JsonException or InvalidOperationException)
        {
            Error = $"The chapter could not be loaded. Adding passages requires an online connection. {exception.Message}";
        }
        finally
        {
            Busy = false;
        }
    }

    private void ClearChapter()
    {
        Verses = null;
        SelectedIds.Clear();
        HasMissingVerses = false;
    }

    public HashSet<long> SelectedIds { get; } = [];
    public bool Busy { get; private set; }
    public string? Error { get; private set; }

    public bool Exists(Verse verse)
    {
        return existing.Any(item =>
            item.Book == verse.Book - 1 &&
            item.Chapter == verse.Chapter &&
            item.VerseNumber == verse.VerseNumber);
    }

    public void Toggle(long id, bool selected)
    {
        if (selected)
            SelectedIds.Add(id);
        else
            SelectedIds.Remove(id);
    }

    public void SelectAll()
    {
        SelectedIds.Clear();
        SelectedIds.UnionWith(Verses!.Where(verse => !Exists(verse)).Select(verse => verse.Id));
    }

    public async Task<bool> AddSelectedAsync()
    {
        if (Busy)
            return false;

        var bookName = SelectedBook!.Name;
        var selected = Verses!.Where(verse => SelectedIds.Contains(verse.Id)).ToList();
        Busy = true;
        Error = null;
        var failures = new List<string>();
        try
        {
            foreach (var verse in selected)
            {
                if (await AddVerseAsync(verse, bookName) is { } failure)
                    failures.Add(failure);
            }
            if (failures.Count == 0)
                return true;

            Error = "Some verses were not added: " + string.Join("; ", failures);
            return false;
        }
        finally
        {
            Busy = false;
        }
    }

    private async Task<string?> AddVerseAsync(Verse verse, string bookName)
    {
        try
        {
            existing.Add(await online.AddMemverseAsync(verse));
            SelectedIds.Remove(verse.Id);
            return null;
        }
        catch (Exception exception) when (
            exception is HttpRequestException or JsonException or InvalidOperationException)
        {
            return $"{bookName} {verse.Chapter}:{verse.VerseNumber}: {exception.Message}";
        }
    }
}

enum AddVerseStage
{
    ChooseBook,
    ChooseChapter,
    ChooseVerses
}
