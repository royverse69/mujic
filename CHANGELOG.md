# Changelog

## 13.7.1

- **Fixed: update checker looped.** 13.7.0 shipped with the `application-version` meta tag still at 13.6.2, so Mujic kept offering an update you already had. The tag is corrected, the checker no longer re-offers a version it just installed, and `npm run check` now fails if the tag and `VERSION` ever disagree.
- **Fixed: artist and song images missing in Wrapped.** Streaming covers are now loaded through the app's media proxy (the same route the lyric share card uses), with the high-resolution cover URL stored for new plays. Covers that are slow to arrive appear as soon as they load.
- **Faster on phones.** Wrapped now renders in two cached layers (animated background at an adaptive frame rate, text/covers only while a card animates in), caps the canvas at 720 px on touch devices, and no longer uses blur-based shadows. Measured with a 6× CPU throttle on a 390 px / 3× DPR viewport: 36–50 fps with no dropped-frame spikes in every style.
- **Backgrounds follow your music.** Each card's background is the blurred cover of the song or artist it is about (your most-played song on most cards), and the Contour and Full Volume colour palettes are derived from that cover.
- **Contour redesigned to match the 2026 artwork:** glowing sound-wave intro with the logo, a darker grainy field, and three share cards (top artists/songs/minutes, top artist/song/album, listening age/status/year-as-a-book) with liquid-contour art on top and coral, periwinkle and lime labels on a dark panel. These cards now appear in every style, in that style's colours.

## 13.7.0

**New: Wrapped** — your year in music as a full-screen, shareable story modelled on Spotify Wrapped 2026, with four selectable looks.
- **Four styles** (switch live inside the story, or in Settings → Library & Listening → Wrapped): *Contour* (2026: globe + topographic lines that react to the audio that is playing), *Mixtape* (2025), *Full Volume* (2024, with live equaliser bars) and *Classic* (2020–21 flat duotone).
- **Cards**: intro, first song of the year, minutes listened, top song, top songs, top artist, top artists, top albums, top genres, listening age, listening clock (peak hour, active days, streak), Sound Status, Your Year as a Book, five top-artist trading cards and a summary card. Cards that need data you don't have (e.g. genre, release year) are skipped.
- **Share**: every card exports as a 1080×1920 PNG, identical to what you see. *Share* uses the system share sheet where available, otherwise the image is saved and a caption is copied. *Save* always downloads the PNG.
- Works for both your own library and streaming. Story controls: tap/click right or left, hold to pause, swipe down or Esc to close, arrow keys, visible pause button; honours reduced-motion and low-end mode.
- Entry points: Home header (both workspaces), a Home banner during Nov–Jan, and Settings.
- Spotify logo: the cards use `icons/Spotify Logo - White.png` / `Spotify Logo - Black.png` (the same files the lyric share card already uses) and fall back to a drawn mark when those files are absent.
- Not included because they need Spotify's servers or other users: Audio Twin, Listening Place, Wrapped Party. Time Machine appears once you have more than one year of data.

**Under the hood**
- `js/wrapped-log.js` (always loaded, ~9 KB) keeps compact per-year aggregates in `localStorage` (`mujic-wrapped-log-v1`) for offline and streaming plays. It never touches play history, play stats or the streaming taste profile. On first run it seeds from existing streaming data (attributed to the current year, since that data has no timestamps); older offline plays are merged from play history once, when Wrapped is first opened.
- `js/wrapped.js` and `css/wrapped.css` load on demand, so startup cost is unchanged.
- "Wipe Library" also clears the Wrapped log. Service worker cache bumped to `mujic-pwa-v13.7.0`.

## 13.6.2

**Startup and "loading screen"**
- The service worker no longer waits on the network to open the app. 13.6.1 revalidated every file on every launch, which on weak mobile data meant 7–30 s on a blank shell. The shell is now cache-first and always comes from one installed version, so `index.html` and its scripts can never disagree. On a stalled connection the app opens in ~0.2 s (was ~7 s).
- The install step is all-or-nothing (`cache.addAll`), so a half-downloaded update can never be activated.
- Streaming-mode modules (six scripts + stylesheet) now download in parallel; they still execute in the same order.
- The 950 KB animated logo is no longer requested during startup; the 20 KB static logo shows first and the animation swaps in after the page has loaded (skipped on Data Saver, 2G and low-end mode).

**Stability**
- The queue list is only built while the queue sheet is open. It used to be rebuilt on every track change (≈160 ms and 7,000 DOM nodes for 500 songs), which froze phones during long streaming sessions.
- Opaque (no-CORS) artwork is no longer stored in the cache; browsers bill each one ~7 MB against the storage quota, which can trigger eviction of offline data.
- Cache-busting update probes (`VERSION?check=…`) are no longer stored.
- `npm run check` now also fails if `sw.js` `CACHE_NAME` does not match `VERSION`.

## 13.6.1

**Fixes**
- Restored a `position: relative` rule (touch devices) and four corner-radius rules that were deleted by mistake in 13.6.0. Without them, tap-feedback layers covered the whole screen and blocked taps and swipes on nav items, icon buttons, album rows and artwork.
- Mini-player volume slider fill now follows the drag.
- Mini-player seek bar is touchable on phones (20 px invisible hit area).
- UI no longer sticks on "playing" when the next track fails to load.
- `npm run check` now guards against both regressions above.

## 13.6.0

**Stability**
- Replaced the 12.6 MB, 268-frame animated logo (decoded three times on phones — the main out-of-memory crash) with a 0.95 MB crop; static version for reduced-motion, low-end mode and footers.
- Service worker: app code is now network-first (no more new `index.html` running stale scripts); removed the 12 MB file from the precache; precache list now covers every module.
- Settings are written to IndexedDB in coalesced batches and flushed when the page is hidden.
- Queue panel and progress bar only touch the DOM when visible; progress uses compositor-only transforms.

**Playback reliability**
- Track changes no longer pause the audio element, so the OS media session never flips to "paused" between songs (lock-screen / notification controls keep working).
- `play()` is called inside the user gesture; the Web Audio context resumes in parallel instead of blocking playback (fixes iOS hangs).
- Streams that stall for 9 s are reloaded once at the same position; AudioContext is resumed whenever the OS suspends it.

**Mini-player**
- Rebuilt: one grid layout, real buttons, 44 px targets, no overlapping controls (previous-track was unreachable on large screens). Works with mouse, touch and pen.
- Added a **Queue** button (mini-player and the full player's lyrics-mode controls), a clickable seek bar with times, and an inline volume slider on desktop.

**Picture-in-Picture**
- New `pip.js`. *Clean* mode shows no address bar; *Full* mode has working queue, lyrics, volume, shuffle, repeat and favourite inside the PiP window.

**SEO / deploy**
- Title, description, canonical, Open Graph, Twitter card, JSON-LD, social image, `sitemap.xml`, `robots.txt`, `404.html`, richer manifest (maskable icon, shortcuts).

**Removed**
- 56 version-specific check scripts, 14 release-note files, `test.html`, `music.mp3`, `backend/` (obsolete Render proxy), `js/backend.js`, `css/redesign.css`, `changlog.json`, ~200 duplicated mini-player CSS rules, and ~400 lines of old PiP/pointer-event patches.
