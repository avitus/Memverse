using FluentAssertions;
using MemverseApp.Core.Data;
using MemverseApp.Core.ViewModels;
using Moq;
using Xunit;

namespace MemverseApp.Core.Tests.ViewModel;

public class AddVerseViewModelTests
{
    private readonly Mock<IOnlineOperations> online = new();

    private AddVerseViewModel CreateViewModel()
    {
        online.Setup(client => client.GetChapterAsync("NIV", It.IsAny<string>(), It.IsAny<int>()))
            .ReturnsAsync([new Verse { Id = 1 }]);
        return new AddVerseViewModel("NIV", [], online.Object);
    }

    [Fact]
    public void VerifyDefaults()
    {
        var vm = CreateViewModel();

        vm.Books.Count.Should().Be(66);
        vm.Stage.Should().Be(AddVerseStage.ChooseBook);
        vm.SelectedBook.Should().BeNull();
        vm.SelectedChapter.Should().NotHaveValue();

        vm.CanAddSelectedVerses.Should().BeFalse();
        vm.CanChooseChapter.Should().BeFalse();
        vm.SelectAllEnabled.Should().Be(false);
        vm.Verses.Should().BeNull();
    }

    [Fact]
    public async Task StageShouldChangeWhenBookIsSelected()
    {
        var vm = CreateViewModel();

        await vm.SelectBookAsync(vm.Books[0]);

        vm.Stage.Should().Be(AddVerseStage.ChooseChapter);
        vm.Chapters.Count().Should().Be(vm.SelectedBook!.ChapterEndings.Length);
        vm.SelectedChapter.Should().NotHaveValue();
        vm.CanChooseChapter.Should().BeTrue();
        online.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task SelectingChapterShouldLoadItsVerses()
    {
        var vm = CreateViewModel();

        await vm.SelectBookAsync(vm.Books[0]);
        await vm.SelectChapterAsync(1);

        vm.Stage.Should().Be(AddVerseStage.ChooseVerses);
        vm.SelectAllEnabled.Should().Be(true);
        vm.Verses.Should().NotBeEmpty();
        online.Verify(client => client.GetChapterAsync("NIV", "Genesis", 1), Times.Once);
    }

    [Fact]
    public async Task ValuesShouldResetWhenStageSwitchesBackToChooseBook()
    {
        var vm = CreateViewModel();

        await vm.SelectBookAsync(vm.Books[0]);
        await vm.SelectChapterAsync(1);
        vm.Toggle(1, true);
        vm.ChooseBook();

        vm.Stage.Should().Be(AddVerseStage.ChooseBook);
        vm.SelectedBook.Should().BeNull();
        vm.SelectedChapter.Should().NotHaveValue();

        vm.CanAddSelectedVerses.Should().BeFalse();
        vm.CanChooseChapter.Should().BeFalse();
        vm.SelectAllEnabled.Should().Be(false);
        vm.Verses.Should().BeNull();
    }

    [Fact]
    public async Task SelectingBookWithSingleChapterShouldLoadThatChapter()
    {
        var vm = CreateViewModel();
        var book = vm.Books.First(book => book.ChapterEndings.Length == 1);

        await vm.SelectBookAsync(book);

        vm.SelectedChapter.Should().Be(1);
        vm.Stage.Should().Be(AddVerseStage.ChooseVerses);
        online.Verify(client => client.GetChapterAsync("NIV", book.Name, 1), Times.Once);
    }

    [Fact]
    public async Task ChoosingChapterInSingleChapterBookShouldKeepLoadedVerses()
    {
        var vm = CreateViewModel();

        await vm.SelectBookAsync(vm.Books.First(book => book.ChapterEndings.Length == 1));
        vm.ChooseChapter();

        vm.Stage.Should().Be(AddVerseStage.ChooseVerses);
        vm.Verses.Should().NotBeEmpty();
    }

    [Fact]
    public async Task FailedChapterLoadShouldShowAnErrorAndClearBusy()
    {
        var vm = CreateViewModel();
        online.Setup(client => client.GetChapterAsync("NIV", "Genesis", 1))
            .ThrowsAsync(new HttpRequestException("Offline"));

        await vm.SelectBookAsync(vm.Books[0]);
        await vm.SelectChapterAsync(1);

        vm.Error.Should().Contain("Offline");
        vm.Busy.Should().BeFalse();
        vm.SelectAllEnabled.Should().BeFalse();
    }

    [Fact]
    public async Task AddingSelectedVersesShouldKeepOnlyFailuresSelectedForRetry()
    {
        var vm = CreateViewModel();
        var first = new Verse { Id = 1, Book = 1, Chapter = 1, VerseNumber = 1 };
        var second = new Verse { Id = 2, Book = 1, Chapter = 1, VerseNumber = 2 };
        online.Setup(client => client.GetChapterAsync("NIV", "Genesis", 1)).ReturnsAsync([first, second]);
        online.SetupSequence(client => client.AddMemverseAsync(first))
            .ThrowsAsync(new HttpRequestException("Offline"))
            .ReturnsAsync(new Memverse { Book = 0, Chapter = 1, VerseNumber = 1 });
        online.Setup(client => client.AddMemverseAsync(second))
            .ReturnsAsync(new Memverse { Book = 0, Chapter = 1, VerseNumber = 2 });
        await vm.SelectBookAsync(vm.Books[0]);
        await vm.SelectChapterAsync(1);
        vm.SelectAll();

        (await vm.AddSelectedAsync()).Should().BeFalse();
        vm.Error.Should().Contain("Genesis 1:1: Offline");
        vm.Busy.Should().BeFalse();
        vm.SelectedIds.Should().Equal(1L);
        vm.Exists(second).Should().BeTrue();

        (await vm.AddSelectedAsync()).Should().BeTrue();
        vm.Error.Should().BeNull();
        vm.SelectedIds.Should().BeEmpty();
        vm.Exists(first).Should().BeTrue();
        online.Verify(client => client.AddMemverseAsync(second), Times.Once);
    }
}
