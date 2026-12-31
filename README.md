<p align="center"><img src="brand/social-banner.png" alt="Magnify" width="100%"></p>

# Magnify

**Presentation software for live worship.** Songs, scripture, media, live video, stage display and a phone
remote, built to be fast under pressure and simple to learn.

> **Beta 0.9.0-beta.1** — thank you for testing. Please tell us what breaks or confuses you
> (Settings → About → *Send feedback*).

## Highlights
- Large Preview / Live monitors, synced output window, second output screen, stage monitor, phone remote
- Songs and a built-in scripture library with in-app Bible downloads; search across all translations
- **Listen for scripture**: offline (Whisper) or online (Deepgram) listening suggests verses as they are quoted,
  follows along with "next verse", and spots passing quotes
- Motion / image / video backgrounds, live video inputs (camera, capture card, screen, network stream)
- Import from PowerPoint and EasyWorship (songs and `.ewb` Bibles)
- Automatic backups and a weekly full-library copy

## Install the beta
Installers are built by GitHub Actions (see **Build installers** below). Download from the repository's
*Actions → Build Magnify → Artifacts* (or *Releases* once a version is tagged).

The beta is **not code-signed yet**, so the first launch shows a warning:

- **Windows**: SmartScreen says "Windows protected your PC" → **More info → Run anyway**.
  If a firewall prompt appears, allow *Private networks* (needed for the phone remote).
- **macOS**: right-click **Magnify** → **Open** → **Open**. If macOS says the app is "damaged", run
  `xattr -cr /Applications/Magnify.app` in Terminal once, then open it. Choose the **arm64** download for
  Apple Silicon (M1+) and **x64** for Intel Macs. Allow Microphone / Camera / Screen Recording when asked.

## Run from source
Install Node.js 20+ then:
```bash
npm install
npm run dev
```
Other commands: `npm test`, `npm run typecheck`, `npm run build`, `npm run dist:win`, `npm run dist:mac`.

## Build installers
Push this repository to GitHub. The workflow in `.github/workflows/build.yml` builds Windows (x64) and macOS
(Apple Silicon and Intel) installers. Tag a release (`git tag v0.9.0-beta.1 && git push --tags`) to publish them
as a pre-release.

## Your data
Everything lives in one folder: Windows `%APPDATA%\Magnify`, macOS `~/Library/Application Support/Magnify`
(Settings → About → *Data folder*). Libraries from earlier "Lumina" versions are copied over on first launch.
Uninstalling never deletes it. Bibles you own (for example purchased EasyWorship Bibles) stay only on your
computer and are never uploaded or bundled.

## Feedback
Use Settings → About → *Copy details* and paste it in your report. The issue link is set in `src/shared/app.ts`.

See `BETA_NOTES.md` for what is and is not tested, and `THIRD_PARTY_NOTICES.md` for licences.
