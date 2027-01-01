using MemverseApp.Core.Services;

namespace MemverseApp.Pwa.Services;

static class UserSetup
{
    public static string? GetRequiredRoute(MemverseState state)
    {
        if (!state.IsSignedIn)
            return "login";
        if (string.IsNullOrWhiteSpace(state.User!.Translation))
            return "settings";
        return state.Verses.Count == 0 ? "add" : null;
    }
}
