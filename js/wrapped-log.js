/* Copyright mujic@royverse69 */
/* Wrapped log — a tiny, always-loaded recorder.
   Keeps compact per-year listening aggregates (songs, artists, albums, genres, days, hours) in localStorage so the
   lazy-loaded Wrapped module (js/wrapped.js) has everything it needs, for offline AND streaming plays alike.
   It never touches existing stores: play history, play stats and the streaming taste profile are unchanged. */
(() => {
    'use strict';
    const KEY = 'mujic-wrapped-log-v1';
    const PREF_KEY = 'mujic-wrapped-prefs-v1';
    const LIMITS = { tracks: 1200, artists: 600, albums: 600 };
    const STYLES = ['contour', 'mixtape', 'volume', 'classic'];
    let log = null, saveTimer = null;

    const readJSON = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch (_) { return fallback; } };
    const clean = (value, max = 160) => String(value == null ? '' : value).trim().slice(0, max);
    const norm = value => clean(value, 200).toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const dayKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    const blankYear = () => ({ plays: 0, on: { n: 0, s: 0 }, off: { n: 0, s: 0 }, tracks: {}, artists: {}, albums: {}, genres: {}, days: {}, hours: new Array(24).fill(0), first: null, approx: false });
    const sanitizeLog = raw => {
        const out = { v: 1, since: Number(raw?.since) || Date.now(), seeded: { off: !!raw?.seeded?.off, on: !!raw?.seeded?.on }, years: {} };
        for (const [year, y] of Object.entries(raw?.years || {})) {
            if (!/^\d{4}$/.test(year) || !y || typeof y !== 'object') continue;
            const base = blankYear();
            out.years[year] = Object.assign(base, y);
            if (!Array.isArray(out.years[year].hours) || out.years[year].hours.length !== 24) out.years[year].hours = new Array(24).fill(0);
            for (const k of ['tracks', 'artists', 'albums', 'genres', 'days']) if (!out.years[year][k] || typeof out.years[year][k] !== 'object') out.years[year][k] = {};
        }
        return out;
    };
    const imageOf = track => {
        const url = clean(track?.artworkMediumUrl || track?.artworkLargeUrl || track?.artworkUrl || track?.artwork || '', 500);
        return /^https?:\/\//i.test(url) ? url : '';
    };

    const ensureYear = year => (log.years[year] = log.years[year] || blankYear());
    const trim = (map, max, score) => {
        const keys = Object.keys(map);
        if (keys.length <= max) return;
        keys.sort((a, b) => score(map[a]) - score(map[b])).slice(0, keys.length - Math.floor(max * 0.9)).forEach(k => delete map[k]);
    };

    function addPlay(y, track, isOnline, when, weight = 1, seconds = null) {
        const dur = seconds != null ? seconds : (Number(track.duration) || 0) * weight;
        const bucket = isOnline ? y.on : y.off;
        bucket.n += weight; bucket.s += dur; y.plays += weight;
        const id = clean(track.id || `${norm(track.title)}|${norm(track.artist)}`, 120);
        if (id) {
            const t = y.tracks[id] || (y.tracks[id] = { t: clean(track.title, 160) || 'Unknown Title', a: clean(track.artist, 160) || 'Unknown Artist', al: clean(track.album, 160), g: clean(track.genre, 60), yr: Number(track.year) || 0, img: imageOf(track), aid: clean(track.artworkId, 80), on: isOnline ? 1 : 0, n: 0, s: 0, f: when, l: when });
            t.n += weight; t.s += dur; t.l = Math.max(t.l || 0, when); t.f = Math.min(t.f || when, when);
            if (!t.img && !t.aid) { t.img = imageOf(track); t.aid = clean(track.artworkId, 80); }
        }
        const artistNames = String(track.artist || '').split(/\s*,\s*|\s+&\s+|\s+feat\.?\s+|\s+ft\.?\s+/i).map(s => clean(s, 120)).filter(s => s && s.toLowerCase() !== 'unknown artist');
        artistNames.forEach(name => {
            const key = norm(name); if (!key) return;
            const a = y.artists[key] || (y.artists[key] = { name, n: 0, s: 0, img: '', aid: '', f: when });
            a.n += weight; a.s += dur / artistNames.length; a.f = Math.min(a.f || when, when);
            if (!a.img && !a.aid) { a.img = imageOf(track); a.aid = clean(track.artworkId, 80); }
        });
        const albumName = clean(track.album, 160);
        if (albumName && !/^unknown album$/i.test(albumName)) {
            const key = norm(albumName) + '|' + norm(String(track.artist || '').split(',')[0]);
            const al = y.albums[key] || (y.albums[key] = { name: albumName, artist: clean(String(track.artist || '').split(',')[0], 120), n: 0, img: '', aid: '' });
            al.n += weight;
            if (!al.img && !al.aid) { al.img = imageOf(track); al.aid = clean(track.artworkId, 80); }
        }
        const genre = clean(track.genre, 60);
        if (genre && !/^unknown$/i.test(genre)) y.genres[genre] = (y.genres[genre] || 0) + weight;
    }

    function seedStreaming() {
        /* One-time import of what the streaming workspace already knows, so existing users do not start from zero.
           Streaming data carries no per-play timestamps, so it is attributed to the current year and flagged. */
        const nowYear = new Date().getFullYear();
        const plays = readJSON('mujic-online-track-plays-v1', {});
        const history = readJSON('mujic-online-history-v1', []);
        const artistStats = readJSON('mujic-online-artist-stats-v1', {});
        const taste = readJSON('mujic-online-taste-v1', {});
        const y = ensureYear(nowYear);
        const meta = new Map((Array.isArray(history) ? history : []).filter(t => t?.id).map(t => [String(t.id), t]));
        for (const [id, count] of Object.entries(plays || {})) {
            const t = meta.get(String(id)); const n = Number(count) || 0;
            if (t && n > 0) addPlay(y, { ...t, id }, true, Date.now(), n);
        }
        for (const [key, a] of Object.entries(artistStats || {})) {
            if (key.startsWith('id:') || !a?.name || !(a.plays > 0)) continue;
            if (a.lastPlayedAt && new Date(a.lastPlayedAt).getFullYear() !== nowYear) continue;
            const k = norm(a.name); if (!k || y.artists[k]) continue;
            y.artists[k] = { name: clean(a.name, 120), n: Number(a.plays) || 0, s: 0, img: /^https?:\/\//i.test(a.image || '') ? clean(a.image, 400) : '', aid: '', f: a.lastPlayedAt || Date.now() };
        }
        const total = taste?.total;
        if (total && total.plays > y.on.n) { y.plays += total.plays - y.on.n; y.on.n = total.plays; y.on.s = Math.max(y.on.s, Number(total.seconds) || 0); }
        Object.entries(taste?.days || {}).forEach(([k, d]) => { if (k.startsWith(String(nowYear)) && d) y.days[k] = { n: d.plays || 0, s: d.seconds || 0 }; });
        y.approx = true;
        log.seeded.on = true;
    }

    function load() {
        if (log) return log;
        const raw = readJSON(KEY, null);
        if (raw && typeof raw === 'object') { log = sanitizeLog(raw); return log; }
        log = sanitizeLog({ since: Date.now(), years: {} });
        try { seedStreaming(); } catch (e) { console.debug('[mujic] wrapped seed skipped', e); }
        save();
        return log;
    }

    function save() {
        clearTimeout(saveTimer); saveTimer = null;
        if (!log) return;
        try { localStorage.setItem(KEY, JSON.stringify(log)); }
        catch (e) {
            // Storage full: drop the long tail and retry once instead of losing the whole log.
            Object.values(log.years).forEach(y => { trim(y.tracks, 400, t => t.n); trim(y.artists, 200, a => a.n); trim(y.albums, 200, a => a.n); });
            try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (_) { /* give up quietly; playback must never break */ }
        }
    }
    const scheduleSave = () => { if (!saveTimer) saveTimer = setTimeout(save, 4000); };

    function record(track, isOnline) {
        if (!track) return;
        try {
            load();
            const now = new Date();
            const y = ensureYear(now.getFullYear());
            addPlay(y, track, !!isOnline, now.getTime());
            const dk = dayKey(now);
            const day = y.days[dk] || (y.days[dk] = { n: 0, s: 0 });
            day.n += 1; day.s += Number(track.duration) || 0;
            y.hours[now.getHours()] += 1;
            if (!y.first) y.first = { t: clean(track.title, 160), a: clean(track.artist, 160), img: imageOf(track), aid: clean(track.artworkId, 80), ts: now.getTime() };
            trim(y.tracks, LIMITS.tracks, t => t.n * 1e9 + (t.l || 0) / 1e4);
            trim(y.artists, LIMITS.artists, a => a.n);
            trim(y.albums, LIMITS.albums, a => a.n);
            scheduleSave();
            updateBanner();
        } catch (e) { console.debug('[mujic] wrapped record skipped', e); }
    }

    /* Offline plays made before this log existed are still in the play-history store. Merge them once. */
    function backfillOffline(events, libraryLookup) {
        load();
        if (log.seeded.off) return false;
        const since = log.since;
        const old = (Array.isArray(events) ? events : []).filter(e => Number(e?.playedAt) > 0 && Number(e.playedAt) < since);
        old.forEach(e => {
            const when = Number(e.playedAt); const d = new Date(when);
            const lib = libraryLookup?.(e.trackId) || {};
            const y = ensureYear(d.getFullYear());
            addPlay(y, { id: e.trackId, title: e.title, artist: e.artist, album: e.album, genre: lib.genre, year: lib.year, duration: lib.duration, artworkId: lib.artworkId }, false, when);
            const dk = dayKey(d); const day = y.days[dk] || (y.days[dk] = { n: 0, s: 0 });
            day.n += 1; day.s += Number(lib.duration) || 0;
            y.hours[d.getHours()] += 1;
            if (!y.first || when < y.first.ts) y.first = { t: clean(e.title, 160), a: clean(e.artist, 160), img: '', aid: clean(lib.artworkId, 80), ts: when };
        });
        log.seeded.off = true; save();
        return old.length > 0;
    }

    /* ---- preferences (style, year) ---- */
    const prefs = () => { const p = readJSON(PREF_KEY, {}); return { style: STYLES.includes(p.style) ? p.style : 'contour', year: Number(p.year) || 0 }; };
    const setPrefs = patch => { const next = { ...prefs(), ...patch }; try { localStorage.setItem(PREF_KEY, JSON.stringify(next)); } catch (_) {} return next; };

    /* ---- Home banner ---- */
    function updateBanner() {
        const banner = document.getElementById('wrapped-banner'); if (!banner) return;
        const y = log?.years?.[new Date().getFullYear()];
        const now = new Date();
        const inSeason = now.getMonth() >= 10 || now.getMonth() === 0; // Nov – Jan
        const ready = !!(y && y.plays >= 5) && inSeason;
        banner.hidden = !ready;
        const label = banner.querySelector('[data-wrapped-banner-year]');
        if (label) label.textContent = String(now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear());
    }

    function wireControls() {
        const select = document.querySelector('select[data-wrapped-pref="style"]');
        if (select) { select.value = prefs().style; select.addEventListener('change', () => setPrefs({ style: select.value })); }
        updateBanner();
    }

    window.addEventListener('pagehide', () => { if (saveTimer) save(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && saveTimer) save(); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { load(); wireControls(); });
    else { load(); wireControls(); }

    window.WrappedLog = {
        STYLES, record, save, backfillOffline, prefs, setPrefs, updateBanner,
        get: () => load(),
        years: () => Object.keys(load().years).map(Number).filter(y => load().years[y].plays > 0).sort((a, b) => b - a),
        clear: () => { log = sanitizeLog({ since: Date.now(), years: {} }); log.seeded.off = true; log.seeded.on = true; save(); updateBanner(); },
        norm
    };
})();
