# Memverse PWA

A Blazor WebAssembly progressive web app for memorizing Bible verses with
[Memverse](https://www.memverse.com/).

## Run locally

Install the .NET 11 SDK, then run:

```powershell
dotnet run --project .\Memverse.Pwa\Memverse.Pwa.csproj
```

Open the local URL printed by the application.

Voice review uses ignored on-device speech assets; prepare them once on Linux
or WSL2 with `python3 vosk-model/install_runtime_assets.py`.
Voice matching keeps word boundaries, except that a written hyphenated word can
match its separately spoken parts. Correct matches are kept even if recognition
later revises them. The trailing word of each recognition result, provisional or
final, is shown only after it has been stable for 250 ms. Verse-ending words,
including the passage's final word, are shown immediately. While the microphone
is active, rating controls appear only after the last verse is complete.

## Review reminders

Open the installed app in a browser that supports Periodic Background Sync
(such as Chrome on Android), then enable review reminders in Settings and allow
notifications. The browser decides when to check, so reminders aren't scheduled
for a specific time or guaranteed every day. When a check finds active verses
due in the device's cached data, it can show one reminder per local day. Tap
the notification to start the current review. No push server is required.

## GitHub Pages

The deployment workflow publishes the app to
<https://avitus.github.io/Memverse/> with the `/Memverse/` base path and a
`404.html` fallback for direct links. It also versions service-worker imports
per deployment to prevent stale cached manifests from blocking updates.
