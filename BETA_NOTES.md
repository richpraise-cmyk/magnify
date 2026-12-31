# Magnify 0.9.0-beta.1 — notes for testers

## Please try
1. First launch (Welcome tour), then import a song and a PowerPoint.
2. Start output on a second screen/projector; unplug it mid-service and replug.
3. Scripture: search, "All translations", Listen (offline first; online needs a Deepgram key and internet).
4. Media → Live: camera / capture card / screen; second output.
5. Phone remote: scan the QR code on the same Wi-Fi.
6. Settings → Backup: choose a folder, run a backup, then Restore.

## Known limits
- Builds are unsigned (see README for the first-launch warnings).
- The installers were produced by CI and have not been verified on every hardware combination.
- Listening accuracy with strong accents varies; try the accent models in Listen settings.
- Phone remote uses plain HTTP on your local network; use a trusted Wi-Fi.
- On macOS, Screen Recording permission is needed for screen capture sources.
- NDI/DeckLink are not built in; use OBS or vMix with the browser-source link.

## Roadmap
Lyrics follow-along, sermon-notes slides, two Bibles side by side, CCLI SongSelect import, code signing.
