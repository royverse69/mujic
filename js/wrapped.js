/* Copyright mujic@royverse69 */
/* Mujic Wrapped — a year-in-music story modelled on Spotify Wrapped (2026 edition) with four selectable looks.
   One canvas renderer draws every card, so what you see on screen is exactly what gets shared as an image.
   Data comes from WrappedLog (js/wrapped-log.js). Lazy-loaded: nothing here runs until the person opens Wrapped. */
(() => {
    'use strict';
    const W = 1080, H = 1920, PAD = 90;
    const SITE = 'royverse69.github.io/mujic';
    const byId = id => document.getElementById(id);
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const ease = x => 1 - Math.pow(1 - clamp(x), 3);
    const fmt = n => Math.round(Number(n) || 0).toLocaleString();
    const reduceMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || State.motion === 'reduced' || document.body.classList.contains('low-end-mode');

    /* ------------------------------------------------------------------ styles */
    const FONT_STACK = `"Circular Std","Spotify Mix",Inter,"Helvetica Neue",Arial,system-ui,sans-serif`;
    const STYLES = {
        contour: {
            id: 'contour', name: 'Contour', tag: '2026', blurb: 'Globe & topographic lines that move with your music.', animated: true,
            palettes: [
                { bg: ['#06150d', '#0c2a1a'], fg: '#f4ffe9', sub: '#9fd6a8', accent: '#1ed760', line: '#58f08a', ink: '#04140a' },
                { bg: ['#0a0f24', '#162a5c'], fg: '#eef3ff', sub: '#9db4f2', accent: '#7fa2ff', line: '#6e8fe8', ink: '#07102b' },
                { bg: ['#1b0a14', '#3d1330'], fg: '#fff0f7', sub: '#e8a1c6', accent: '#ff6fb1', line: '#f0569e', ink: '#2a0a1d' },
                { bg: ['#f1efe4', '#dfe9d2'], fg: '#0a2a15', sub: '#3f6b4b', accent: '#14a84b', line: '#2c8a4e', ink: '#f1efe4' },
                { bg: ['#1c1405', '#3a2b08'], fg: '#fff7e0', sub: '#e0c070', accent: '#ffc933', line: '#e8b320', ink: '#241a04' }
            ]
        },
        mixtape: {
            id: 'mixtape', name: 'Mixtape', tag: '2025', blurb: 'A visual mixtape: paper, tape and bold type.', animated: true,
            palettes: [
                { bg: ['#f3efe2', '#f3efe2'], fg: '#0f6b34', sub: '#4d7a5c', accent: '#1ed760', line: '#0f6b34', ink: '#06210f' },
                { bg: ['#101010', '#101010'], fg: '#d8ff6a', sub: '#a8c85a', accent: '#d8ff6a', line: '#3a4a12', ink: '#101010' },
                { bg: ['#ff5a3c', '#ff5a3c'], fg: '#fff1e4', sub: '#ffd2bd', accent: '#fff1e4', line: '#c8381d', ink: '#3b0f05' },
                { bg: ['#b9a4ff', '#b9a4ff'], fg: '#1c0f4d', sub: '#4a3a8f', accent: '#1c0f4d', line: '#8f78f0', ink: '#efe9ff' },
                { bg: ['#ffd8e6', '#ffd8e6'], fg: '#7a0b3a', sub: '#a8436f', accent: '#e8175d', line: '#f29bbb', ink: '#fff0f5' }
            ]
        },
        volume: {
            id: 'volume', name: 'Full Volume', tag: '2024', blurb: 'Loud colour, glowing blobs and live equaliser bars.', animated: true,
            palettes: [
                { bg: ['#12010a', '#2a0420'], fg: '#ffffff', sub: '#ffb3dc', accent: '#ff4fa3', line: '#ff8a3d', ink: '#1a0212' },
                { bg: ['#0a0126', '#1c0a5e'], fg: '#ffffff', sub: '#c7b8ff', accent: '#8f6bff', line: '#3de0ff', ink: '#0a0126' },
                { bg: ['#021a0e', '#05381d'], fg: '#ffffff', sub: '#a6f5c4', accent: '#1ed760', line: '#d8ff3d', ink: '#021a0e' },
                { bg: ['#1c0600', '#401200'], fg: '#ffffff', sub: '#ffc9a1', accent: '#ff7a2f', line: '#ffd23d', ink: '#1c0600' },
                { bg: ['#00182a', '#003a5e'], fg: '#ffffff', sub: '#a9dcff', accent: '#3db8ff', line: '#ff4fa3', ink: '#00182a' }
            ]
        },
        classic: {
            id: 'classic', name: 'Classic', tag: '2020–21', blurb: 'Flat duotone colour with big geometric shapes.', animated: false,
            palettes: [
                { bg: ['#1db954', '#1db954'], fg: '#0b0b0b', sub: '#0b3d1c', accent: '#f037a5', line: '#f037a5', ink: '#ffffff' },
                { bg: ['#f037a5', '#f037a5'], fg: '#1a0a2e', sub: '#5a0a38', accent: '#450af5', line: '#450af5', ink: '#ffffff' },
                { bg: ['#450af5', '#450af5'], fg: '#ffffff', sub: '#cdbfff', accent: '#ffcd00', line: '#ffcd00', ink: '#1a0a2e' },
                { bg: ['#ff6437', '#ff6437'], fg: '#1b0900', sub: '#7a2a0e', accent: '#ffcd00', line: '#450af5', ink: '#1b0900' },
                { bg: ['#509bf5', '#509bf5'], fg: '#06182e', sub: '#14416f', accent: '#1db954', line: '#ffffff', ink: '#ffffff' }
            ]
        }
    };

    /* ------------------------------------------------------------------ helpers */
    const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    const hash = str => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
    const rgba = (hex, a) => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex); if (!m) return hex; return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`; };
    const roundRect = (c, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    const lum = hex => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex); if (!m) return 0; const f = v => { v = parseInt(v, 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[1]) + 0.7152 * f(m[2]) + 0.0722 * f(m[3]); };
    const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const hourLabel = h => `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`;

    function setFont(c, size, weight, family = FONT_STACK) { c.font = `${weight} ${Math.round(size)}px ${family}`; }
    function wrap(c, str, maxW) {
        const words = String(str).split(/\s+/).filter(Boolean); const lines = []; let line = '';
        for (const w of words) {
            const test = line ? `${line} ${w}` : w;
            if (c.measureText(test).width <= maxW || !line) line = test; else { lines.push(line); line = w; }
        }
        if (line) lines.push(line);
        return lines;
    }
    /* Draws text, shrinking until it fits `maxLines` lines. Returns the y just below the block. */
    function text(c, str, x, y, o = {}) {
        const { size = 48, weight = 800, color = '#fff', align = 'left', max = W - PAD * 2, lines = 1, lh = 1.08, alpha = 1, upper = false, minScale = 0.5, ls = 0 } = o;
        let s = upper ? String(str).toUpperCase() : String(str);
        let fs = size, rows;
        for (;;) {
            setFont(c, fs, weight);
            try { c.letterSpacing = `${ls}px`; } catch (_) {}
            rows = wrap(c, s, max);
            const widest = Math.max(...rows.map(r => c.measureText(r).width));
            if ((rows.length <= lines && widest <= max) || fs <= size * minScale) break;
            fs -= 2;
        }
        if (rows.length > lines) { rows = rows.slice(0, lines); let last = rows[lines - 1]; while (last.length > 1 && c.measureText(last + '…').width > max) last = last.slice(0, -1); rows[lines - 1] = last.replace(/[\s.,;:!-]+$/, '') + '…'; }
        c.save(); c.globalAlpha *= alpha; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
        rows.forEach((r, i) => c.fillText(r, x, y + fs * 0.82 + i * fs * lh));
        c.restore();
        try { c.letterSpacing = '0px'; } catch (_) {}
        return y + fs * 0.82 + (rows.length - 1) * fs * lh + fs * 0.3;
    }
    const reveal = (c, p, i, fn, dy = 46) => { const r = ease(p * 1.35 - i * 0.14); if (r <= 0) return; c.save(); c.globalAlpha *= r; c.translate(0, (1 - r) * dy); fn(r); c.restore(); };

    function drawArt(c, img, x, y, w, h, radius, seed, pal) {
        c.save(); roundRect(c, x, y, w, h, radius); c.clip();
        if (img && img.naturalWidth > 1) {
            const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
            c.drawImage(img, x + (w - img.naturalWidth * s) / 2, y + (h - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
        } else {
            const hue = hash(seed) % 360;
            const g = c.createLinearGradient(x, y, x + w, y + h);
            g.addColorStop(0, `hsl(${hue},62%,38%)`); g.addColorStop(1, `hsl(${(hue + 50) % 360},70%,24%)`);
            c.fillStyle = g; c.fillRect(x, y, w, h);
            c.fillStyle = 'rgba(255,255,255,.85)'; c.textAlign = 'center'; c.textBaseline = 'middle'; setFont(c, Math.min(w, h) * 0.42, 800);
            c.fillText((String(seed).trim()[0] || '♪').toUpperCase(), x + w / 2, y + h / 2 + h * 0.02);
        }
        c.restore();
    }

    /* ------------------------------------------------------------------ Spotify logo (uses the repo's logo files when present) */
    const logoCache = new Map();
    function loadLogo(light) {
        const key = light ? 'black' : 'white';
        if (logoCache.has(key)) return logoCache.get(key);
        const file = light ? 'Spotify%20Logo%20-%20Black.png' : 'Spotify%20Logo%20-%20White.png';
        const sources = [new URL(`./icons/${file}`, location.href).href, `https://raw.githubusercontent.com/royverse69/mujic/main/icons/${file}`];
        const promise = new Promise(resolve => {
            let i = 0; const timer = setTimeout(() => resolve(null), 1600);
            const next = () => {
                if (i >= sources.length) { clearTimeout(timer); resolve(null); return; }
                const img = new Image(); img.decoding = 'async';
                if (new URL(sources[i], location.href).origin !== location.origin) img.crossOrigin = 'anonymous';
                img.onload = () => { clearTimeout(timer); resolve(img.naturalWidth > 1 ? img : null); };
                img.onerror = () => { i++; next(); };
                img.src = sources[i];
            };
            next();
        });
        logoCache.set(key, promise);
        return promise;
    }
    const logos = { white: null, black: null };
    function drawSpotifyMark(c, x, y, size, fg, bg) {
        c.save(); c.fillStyle = fg; c.beginPath(); c.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = bg; c.lineCap = 'round';
        [[0.32, 0.46, 0.078], [0.36, 0.60, 0.064], [0.40, 0.73, 0.052]].forEach(([half, yy, lw], idx) => {
            c.lineWidth = size * lw; c.beginPath();
            const cx = x + size / 2, top = y + size * yy;
            c.moveTo(cx - size * half - (idx === 0 ? size * 0.04 : 0), top - size * (0.06 - idx * 0.012));
            c.quadraticCurveTo(cx, top - size * (0.17 - idx * 0.03), cx + size * half + (idx === 0 ? size * 0.04 : 0), top + size * (0.05 - idx * 0.005));
            c.stroke();
        });
        c.restore();
    }
    function drawBrand(c, pal, light) {
        const logo = light ? logos.black : logos.white; const y = 168;
        if (logo) {
            const h = 56, w = logo.naturalWidth / logo.naturalHeight * h;
            c.drawImage(logo, PAD, y, w, h);
        } else {
            drawSpotifyMark(c, PAD, y, 56, pal.fg, pal.bg[0]);
            text(c, 'Spotify', PAD + 72, y + 6, { size: 46, weight: 800, color: pal.fg, max: 300 });
        }
    }
    const isLight = pal => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(pal.bg[0]); return !!m && (parseInt(m[1], 16) * 299 + parseInt(m[2], 16) * 587 + parseInt(m[3], 16) * 114) / 1000 > 150; };

    /* ------------------------------------------------------------------ background painters */
    const grainCache = new Map();
    function grain(w, h) {
        const key = `${w}x${h}`; if (grainCache.has(key)) return grainCache.get(key);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); const r = rng(77);
        for (let i = 0; i < Math.round(w * h / 380); i++) { g.fillStyle = r() > 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.08)'; g.fillRect(r() * w, r() * h, 1.6, 1.6); }
        grainCache.set(key, cv); return cv;
    }
    const PAINTERS = {
        contour(c, pal, t, audio, seed, slide) {
            const g = c.createLinearGradient(0, 0, W * 0.3, H); g.addColorStop(0, pal.bg[0]); g.addColorStop(1, pal.bg[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
            const r = rng(seed * 31 + 7); const bump = audio.level * 26;
            const centers = [[W * (0.15 + r() * 0.5), H * (0.18 + r() * 0.2), 0], [W * (0.55 + r() * 0.4), H * (0.62 + r() * 0.2), 2.1], [W * (0.1 + r() * 0.3), H * (0.9 + r() * 0.08), 4.2]];
            centers.forEach(([cx, cy, ph], ci) => {
                const f1 = r() * 6, f2 = r() * 6, f3 = r() * 6;
                for (let k = 1; k <= 16; k++) {
                    const R = 70 + k * 58; c.beginPath();
                    for (let s = 0; s <= 120; s++) {
                        const a = s / 120 * Math.PI * 2;
                        const rr = R * (1 + 0.1 * Math.sin(3 * a + f1 + t * 0.22 + ph) + 0.06 * Math.sin(5 * a + f2 - t * 0.17) + 0.035 * Math.sin(8 * a + f3 + t * 0.3)) + bump * Math.sin(4 * a + k * 0.6 + t);
                        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.9;
                        s ? c.lineTo(px, py) : c.moveTo(px, py);
                    }
                    c.closePath(); c.strokeStyle = rgba(pal.line, k % 4 === 0 ? 0.5 : 0.2 + (ci === 0 ? 0.08 : 0)); c.lineWidth = k % 4 === 0 ? 3.4 : 2; c.stroke();
                }
            });
            if (slide?.globe) { // wireframe globe
                const gx = W - 300, gy = 420, gr = 250, spin = t * 0.35;
                c.save(); c.strokeStyle = rgba(pal.accent, 0.7); c.lineWidth = 3;
                c.beginPath(); c.arc(gx, gy, gr, 0, Math.PI * 2); c.stroke();
                for (let i = 0; i < 6; i++) { const rx = Math.abs(Math.cos(spin + i * Math.PI / 6)) * gr; c.beginPath(); c.ellipse(gx, gy, Math.max(2, rx), gr, 0, 0, Math.PI * 2); c.stroke(); }
                for (let i = -2; i <= 2; i++) { const yy = gy + i * gr / 3, rx = Math.sqrt(Math.max(0, gr * gr - (i * gr / 3) ** 2)); c.beginPath(); c.ellipse(gx, yy, rx, rx * 0.12, 0, 0, Math.PI * 2); c.stroke(); }
                c.restore();
            }
        },
        mixtape(c, pal, t, audio, seed) {
            c.fillStyle = pal.bg[0]; c.fillRect(0, 0, W, H);
            const r = rng(seed * 17 + 3);
            // halftone corner
            c.fillStyle = rgba(pal.line, 0.35);
            for (let gy = 0; gy < 14; gy++) for (let gx = 0; gx < 14; gx++) { const d = (gx + gy) / 26; const rad = (1 - d) * 15; if (rad > 1.2) { c.beginPath(); c.arc(W - 40 - gx * 36, H - 40 - gy * 36, rad, 0, Math.PI * 2); c.fill(); } }
            // tape band
            c.save(); c.translate(W / 2, H * (0.58 + r() * 0.1)); c.rotate(-0.2 + r() * 0.1 + Math.sin(t * 0.3) * 0.012);
            c.fillStyle = rgba(pal.accent, 0.18); c.fillRect(-W, -90, W * 2, 180);
            c.fillStyle = rgba(pal.accent, 0.5); c.fillRect(-W, -90, W * 2, 8); c.fillRect(-W, 82, W * 2, 8);
            c.restore();
            // cassette reel stickers
            [[W * 1.0, H * 0.47, 150], [W * 0.0, H * 0.985, 120]].forEach(([x, y, rad], i) => {
                c.save(); c.translate(x, y); c.rotate(t * (i ? -0.4 : 0.4));
                c.strokeStyle = rgba(pal.fg, 0.55); c.lineWidth = 5; c.beginPath(); c.arc(0, 0, rad, 0, Math.PI * 2); c.stroke();
                c.beginPath(); c.arc(0, 0, rad * 0.4, 0, Math.PI * 2); c.stroke();
                for (let k = 0; k < 6; k++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(rad * 0.4, 0); c.lineTo(rad * 0.62, 0); c.stroke(); }
                c.restore();
            });
            c.globalAlpha = 0.9; c.drawImage(grain(W, H), 0, 0); c.globalAlpha = 1;
        },
        volume(c, pal, t, audio, seed) {
            const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, pal.bg[0]); g.addColorStop(1, pal.bg[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
            const r = rng(seed * 13 + 5);
            [[pal.accent, 0.55], [pal.line, 0.4], [pal.accent, 0.35]].forEach(([col, a], i) => {
                const x = W * (0.2 + r() * 0.6) + Math.sin(t * 0.4 + i * 2) * 70, y = H * (0.12 + i * 0.34 + r() * 0.1) + Math.cos(t * 0.35 + i) * 60, rad = 420 + audio.level * 90;
                const rg = c.createRadialGradient(x, y, 0, x, y, rad); rg.addColorStop(0, rgba(col, a)); rg.addColorStop(1, rgba(col, 0));
                c.fillStyle = rg; c.fillRect(0, 0, W, H);
            });
            // equaliser bars
            const n = 20, bw = (W - PAD * 2) / n;
            for (let i = 0; i < n; i++) {
                const bin = audio.bins ? audio.bins[Math.floor(i * audio.bins.length / n / 1.6)] / 255 : 0;
                const sim = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 0.7) * Math.cos(t * 0.9 + i * 0.3);
                const hgt = 34 + (audio.bins ? bin * 0.9 + 0.1 * sim : sim * 0.8) * 90;
                c.fillStyle = rgba(i % 2 ? pal.accent : pal.line, 0.9); roundRect(c, PAD + i * bw + 4, H - 112 - hgt, bw - 8, hgt, 14); c.fill();
            }
            // sparkles
            c.fillStyle = rgba(pal.fg, 0.8);
            for (let i = 0; i < 7; i++) { const x = r() * W, y = r() * H * 0.9, s = 10 + r() * 22 * (0.7 + 0.3 * Math.sin(t * 2 + i)); c.beginPath(); c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s); c.fill(); }
        },
        classic(c, pal, t, audio, seed) {
            c.fillStyle = pal.bg[0]; c.fillRect(0, 0, W, H);
            c.fillStyle = pal.accent;
            const kind = seed % 4; // shapes stay in the bottom corners so they never sit under the text
            if (kind === 0) { c.beginPath(); c.arc(W + 40, H + 30, 320, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(-40, H + 10); c.lineTo(380, H + 10); c.lineTo(-40, H - 300); c.closePath(); c.fill(); }
            else if (kind === 1) { c.beginPath(); c.arc(-30, H + 20, 300, 0, Math.PI * 2); c.fill(); c.fillRect(W - 230, H - 260, 300, 330); }
            else if (kind === 2) { roundRect(c, W * 0.42, H - 250, W * 0.8, 400, 200); c.fill(); c.beginPath(); c.arc(-20, H - 60, 170, 0, Math.PI * 2); c.fill(); }
            else { c.beginPath(); c.arc(W - 40, H + 20, 330, Math.PI, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(-40, H + 10); c.lineTo(-40, H - 340); c.lineTo(300, H + 10); c.closePath(); c.fill(); }
        }
    };

    /* ------------------------------------------------------------------ report builder */
    const sortBy = (list, key = 'n') => list.sort((a, b) => (b[key] || 0) - (a[key] || 0) || (b.l || 0) - (a.l || 0));
    function offlineSeconds(year) {
        let s = 0; for (const [k, d] of Object.entries(State.playStats?.days || {})) if (k.startsWith(String(year))) s += Number(d.seconds) || 0; return s;
    }
    function longestStreak(days) {
        const keys = Object.keys(days).filter(k => days[k].n > 0).sort(); let best = 0, run = 0, prev = null;
        for (const k of keys) { const d = new Date(k + 'T00:00:00'); run = prev && Math.round((d - prev) / 86400000) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
        return best;
    }
    function statusFor(rep) {
        const total = rep.plays || 1, top = rep.songs[0], art = rep.artists[0];
        const night = (rep.hours.slice(0, 5).reduce((a, b) => a + b, 0) + rep.hours[22] + rep.hours[23]) / total;
        const morning = rep.hours.slice(5, 10).reduce((a, b) => a + b, 0) / total;
        if (top && top.n / total >= 0.08 && top.n >= 5) return { name: 'Committed', line: `You found “${top.t}” and never looked back — ${fmt(top.n)} plays.` };
        if (rep.artists.length >= 40 && art && art.n / total < 0.1) return { name: 'Situationship', line: `${fmt(rep.artists.length)} artists, and you couldn’t pick just one.` };
        if (night >= 0.4) return { name: 'Night Owl Affair', line: `${Math.round(night * 100)}% of your listening happened after dark.` };
        if (morning >= 0.35) return { name: 'Early Bird Romance', line: `${Math.round(morning * 100)}% of your plays came before 10 AM.` };
        if (art && art.n / total >= 0.25) return { name: 'Loyalist', line: `${art.name} made up ${Math.round(art.n / total * 100)}% of your year.` };
        return { name: 'Slow Burn', line: `${fmt(rep.activeDays)} active days, one song at a time.` };
    }
    function bookTitle(rep) {
        const a = rep.artists[0]?.name || 'the Unknown', g = rep.genres[0]?.name, h = rep.peakHour;
        const when = h >= 22 || h < 5 ? 'Midnight' : h < 12 ? 'Morning' : h < 18 ? 'Afternoon' : 'Evening';
        const options = [`The ${when} Chronicles of ${a}`, `${a}: A ${rep.year} Story`, `Chasing ${a} Until ${hourLabel((h + 2) % 24)}`, `${fmt(rep.activeDays)} Days of ${g || 'Good Music'}`, `The Year of ${a}`, `${when} Songs & Other Obsessions`];
        return options[hash(a + rep.year) % options.length];
    }
    function buildReport(year, source) {
        const y = source || WrappedLog.get().years[year]; if (!y) return null;
        const songs = sortBy(Object.entries(y.tracks).map(([id, t]) => ({ id, ...t })));
        const artists = sortBy(Object.values(y.artists).map(a => ({ ...a })));
        const albums = sortBy(Object.values(y.albums).map(a => ({ ...a })));
        const genres = Object.entries(y.genres).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n);
        const offActual = source ? 0 : offlineSeconds(year);
        const seconds = (offActual > 0 ? offActual : y.off.s) + y.on.s;
        const hours = y.hours.slice(); const peakHour = hours.indexOf(Math.max(...hours));
        const dayEntries = Object.entries(y.days).sort((a, b) => b[1].n - a[1].n);
        artists.forEach(a => { // art + top song + stats per artist, for the trading cards
            const mine = songs.filter(s => WrappedLog.norm(s.a).includes(WrappedLog.norm(a.name)));
            a.songCount = mine.length; a.topSong = mine[0]?.t || ''; if (!a.img && !a.aid && mine[0]) { a.img = mine[0].img; a.aid = mine[0].aid; }
            a.minutes = Math.round((a.s || mine.reduce((t, s) => t + (s.s || 0) * 0.0, 0)) / 60);
        });
        albums.forEach(al => { if (!al.img && !al.aid) { const s = songs.find(x => x.al === al.name); if (s) { al.img = s.img; al.aid = s.aid; } } });
        const withYear = songs.filter(s => s.yr > 1950 && s.yr <= year); const wTotal = withYear.reduce((t, s) => t + s.n, 0);
        let listeningAge = null, era = null;
        if (wTotal >= 10) { const sorted = withYear.slice().sort((a, b) => a.yr - b.yr); let acc = 0; for (const s of sorted) { acc += s.n; if (acc >= wTotal / 2) { era = s.yr; break; } } listeningAge = clamp((year - era) + 17, 16, 90, 0); }
        const rep = { year, plays: y.plays, minutes: Math.round(seconds / 60), songs, artists, albums, genres, hours, peakHour, activeDays: Object.keys(y.days).length, streak: longestStreak(y.days), topDay: dayEntries[0] ? { key: dayEntries[0][0], n: dayEntries[0][1].n } : null, first: y.first, listeningAge, era, approx: !!y.approx, sample: !!source };
        rep.status = statusFor(rep); rep.book = bookTitle(rep);
        return rep;
    }
    function sampleYear(year) {
        const names = ['Neon Harbor', 'The Glass Fields', 'Maya Lorne', 'Static Bloom', 'Kite & Co', 'Juno Park', 'Velvet Static'];
        const songTitles = ['Midnight Transit', 'Paper Lanterns', 'Slow Motion Summer', 'Echoes on Route 9', 'Golden Hour Static', 'Afterglow', 'Tidal', 'Hollow Light', 'Open Windows', 'Coastline'];
        const albums = ['Night Shift', 'Paper Suns', 'Late Bloom', 'Harbor Lights'];
        const genres = { 'Indie Pop': 190, 'Electronic': 140, 'Alt R&B': 90, 'Dream Pop': 60, 'Folk': 35 };
        const y = { plays: 0, on: { n: 0, s: 0 }, off: { n: 0, s: 0 }, tracks: {}, artists: {}, albums: {}, genres, days: {}, hours: new Array(24).fill(0), first: { t: 'Paper Lanterns', a: 'Maya Lorne', img: '', aid: '', ts: new Date(year, 0, 1, 0, 14).getTime() }, approx: false };
        const r = rng(2026);
        songTitles.forEach((t, i) => { const n = Math.round(120 / (i + 1.6)) + 4; y.tracks['s' + i] = { t, a: names[i % names.length], al: albums[i % albums.length], g: '', yr: 2008 + (i * 2) % 16, img: '', aid: '', on: 0, n, s: n * 210, f: 1, l: 1 + i }; y.plays += n; });
        names.forEach((nm, i) => { const n = Math.round(260 / (i + 1.4)); y.artists[WrappedLog.norm(nm)] = { name: nm, n, s: n * 210, img: '', aid: '', f: 1 }; });
        albums.forEach((al, i) => { y.albums[al] = { name: al, artist: names[i], n: 90 - i * 18, img: '', aid: '' }; });
        for (let d = 0; d < 260; d++) { const dt = new Date(year, 0, 1 + d); const k = `${year}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`; y.days[k] = { n: 2 + Math.floor(r() * 9), s: 1000 }; }
        for (let h = 0; h < 24; h++) y.hours[h] = Math.round(10 + 60 * Math.exp(-Math.pow((h - 22.5 + (h < 6 ? 24 : 0)) / 3.2, 2)) + r() * 8);
        y.off.s = y.plays * 215; y.off.n = y.plays;
        return y;
    }

    /* ------------------------------------------------------------------ slides */
    const MIN_PLAYS = 3;
    function buildSlides(rep) {
        const S = []; const push = (kind, extra = {}) => S.push({ kind, ...extra });
        push('intro', { globe: true, dur: 5200, alt: `Your ${rep.year} Wrapped` });
        if (rep.first) push('first', { dur: 6000, alt: `Your first song of ${rep.year} was ${rep.first.t} by ${rep.first.a}` });
        push('minutes', { dur: 6500, alt: `You listened for ${fmt(rep.minutes)} minutes` });
        if (rep.songs[0]) { push('song1', { dur: 6500, globe: false, alt: `Your top song was ${rep.songs[0].t}` }); push('songs', { dur: 7500, alt: 'Your top songs' }); }
        if (rep.artists[0]) { push('artist1', { dur: 6500, alt: `Your top artist was ${rep.artists[0].name}` }); push('artists', { dur: 7500, alt: 'Your top artists' }); }
        if (rep.albums.length) push('albums', { dur: 7000, alt: 'Your top albums' });
        if (rep.genres.length) push('genres', { dur: 7000, alt: 'Your top genres' });
        if (rep.listeningAge) push('age', { dur: 6500, alt: `Your listening age is ${rep.listeningAge}` });
        push('clock', { dur: 7000, alt: `You listen most around ${hourLabel(rep.peakHour)}` });
        push('status', { dur: 6500, alt: `Your sound status is ${rep.status.name}` });
        push('book', { dur: 6500, alt: `Your year as a book: ${rep.book}` });
        rep.artists.slice(0, 5).forEach((a, i) => push('card', { rank: i, dur: 5200, alt: `Trading card ${i + 1}: ${a.name}` }));
        push('summary', { dur: 12000, alt: 'Your year in music summary' });
        S.forEach((s, i) => { s.index = i; s.seed = 3 + i * 5; });
        return S;
    }

    /* ------------------------------------------------------------------ slide renderer */
    function drawSlide(c, slide, rep, style, ctx2) {
        const { t, p, audio, imgs } = ctx2;
        const pal = style.palettes[(slide.index + (slide.kind === 'summary' ? 1 : 0)) % style.palettes.length];
        const fg = pal.fg, sub = pal.sub, light = isLight(pal);
        const small = contrast(pal.accent, pal.bg[0]) >= 3 ? pal.accent : pal.fg; // accent for small text only when it stays readable
        c.save(); c.setTransform(ctx2.scale, 0, 0, ctx2.scale, 0, 0);
        PAINTERS[style.id](c, pal, t, audio, slide.seed, slide);
        drawBrand(c, pal, light);
        text(c, `${rep.year}`, W - PAD, 176, { size: 44, weight: 800, color: fg, align: 'right', max: 300, alpha: 0.9 });
        const kicker = (str, y = 330) => reveal(c, p, 0, () => text(c, str, PAD, y, { size: 44, weight: 700, color: sub, max: W - PAD * 2, lines: 2, lh: 1.15 }));
        const art = key => imgs.get(key) || null;
        const classic = style.id === 'classic', radius = style.id === 'mixtape' ? 14 : style.id === 'volume' ? 56 : classic ? 0 : 36;
        const heavy = classic ? 900 : 800;
        const K = slide.kind;

        if (K === 'intro') {
            reveal(c, p, 0, () => text(c, 'Your', PAD, 560, { size: 120, weight: heavy, color: fg }));
            reveal(c, p, 1, () => text(c, String(rep.year), PAD - 8, 650, { size: 430, weight: 900, color: pal.accent, max: W - PAD * 2 + 8, ls: -14 }));
            reveal(c, p, 2, () => text(c, 'Wrapped', PAD, 1080, { size: 220, weight: 900, color: fg, max: W - PAD * 2, ls: -6 }));
            reveal(c, p, 3, () => text(c, rep.sample ? 'A sample of what your year could look like.' : 'Your year in music, in one story.', PAD, 1380, { size: 52, weight: 600, color: sub, lines: 2, max: 800 }));
        } else if (K === 'first') {
            kicker('Let’s start at the very beginning');
            reveal(c, p, 1, () => drawArt(c, art('first'), (W - 700) / 2, 560, 700, 700, radius, rep.first.t, pal));
            reveal(c, p, 2, () => { const y2 = text(c, rep.first.t, PAD, 1330, { size: 76, weight: heavy, color: fg, lines: 2 }); text(c, rep.first.a, PAD, y2 + 8, { size: 50, weight: 600, color: sub, lines: 1 }); });
            reveal(c, p, 3, () => text(c, `Your first play of ${rep.year}${rep.first.ts ? ' · ' + new Date(rep.first.ts).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) : ''}`, PAD, 1630, { size: 38, weight: 600, color: sub, lines: 1 }));
        } else if (K === 'minutes') {
            kicker('You spent');
            reveal(c, p, 1, () => { const n = Math.round(rep.minutes * ease(p * 1.1)); text(c, fmt(n), PAD, 620, { size: 330, weight: 900, color: pal.accent, max: W - PAD * 2, ls: -10 }); });
            reveal(c, p, 2, () => text(c, `minutes listening in ${rep.year}.`, PAD, 980, { size: 84, weight: heavy, color: fg, lines: 2 }));
            reveal(c, p, 3, () => {
                const days = rep.minutes / 1440, albumsN = Math.round(rep.minutes / 45);
                const line = days >= 1 ? `That’s ${days.toFixed(days >= 10 ? 0 : 1)} full days of music.` : `That’s about ${fmt(albumsN)} albums back to back.`;
                const y2 = text(c, line, PAD, 1240, { size: 54, weight: 700, color: fg, lines: 2 });
                text(c, `${fmt(rep.plays)} plays · ${fmt(rep.artists.length)} artists · ${fmt(rep.songs.length)} songs${rep.approx ? ' · includes earlier streaming history' : ''}`, PAD, y2 + 24, { size: 38, weight: 600, color: sub, lines: 2 });
            });
        } else if (K === 'song1') {
            const s = rep.songs[0]; kicker('Your top song');
            reveal(c, p, 1, () => drawArt(c, art('song:0'), (W - 720) / 2, 520, 720, 720, radius, s.t, pal));
            reveal(c, p, 2, () => { const y2 = text(c, s.t, PAD, 1300, { size: 88, weight: heavy, color: fg, lines: 2 }); text(c, s.a, PAD, y2 + 6, { size: 52, weight: 600, color: sub }); });
            reveal(c, p, 3, () => text(c, `${fmt(s.n)} plays · ${fmt(Math.round(s.s / 60))} minutes`, PAD, 1640, { size: 46, weight: 800, color: small, lines: 1 }));
        } else if (K === 'songs' || K === 'artists' || K === 'albums') {
            const rows = K === 'songs' ? rep.songs : K === 'artists' ? rep.artists : rep.albums;
            kicker(K === 'songs' ? 'Your top songs' : K === 'artists' ? 'Your top artists' : 'Your top albums');
            rows.slice(0, 5).forEach((row, i) => reveal(c, p, i + 1, () => {
                const y0 = 470 + i * 236, title = K === 'artists' ? row.name : K === 'songs' ? row.t : row.name, subtitle = K === 'songs' ? row.a : K === 'albums' ? row.artist : `${fmt(row.n)} plays`;
                text(c, String(i + 1), PAD, y0 + 30, { size: 90, weight: 900, color: i === 0 ? small : sub, max: 80 });
                const key = `${K === 'songs' ? 'song' : K === 'artists' ? 'artist' : 'album'}:${i}`;
                drawArt(c, art(key), PAD + 110, y0, 180, 180, K === 'artists' ? 90 : Math.min(radius, 30), title, pal);
                text(c, title, PAD + 330, y0 + 24, { size: 52, weight: heavy, color: fg, max: W - PAD * 2 - 330, lines: 2, lh: 1.05 });
                text(c, subtitle, PAD + 330, y0 + 124, { size: 36, weight: 600, color: sub, max: W - PAD * 2 - 330 });
                if (K !== 'artists') text(c, `${fmt(row.n)} plays`, W - PAD, y0 + 150, { size: 30, weight: 700, color: small, align: 'right', max: 240 });
            }, 30));
        } else if (K === 'artist1') {
            const a = rep.artists[0]; kicker('Your top artist');
            reveal(c, p, 1, () => { c.save(); c.beginPath(); c.arc(W / 2, 860, 360, 0, Math.PI * 2); c.clip(); drawArt(c, art('artist:0'), W / 2 - 360, 500, 720, 720, 0, a.name, pal); c.restore(); c.strokeStyle = pal.accent; c.lineWidth = 12; c.beginPath(); c.arc(W / 2, 860, 372, 0, Math.PI * 2); c.stroke(); });
            reveal(c, p, 2, () => text(c, a.name, W / 2, 1290, { size: 120, weight: 900, color: fg, align: 'center', lines: 2, ls: -3 }));
            reveal(c, p, 3, () => text(c, `${fmt(a.n)} plays${a.minutes ? ' · ' + fmt(a.minutes) + ' minutes' : ''}`, W / 2, 1620, { size: 50, weight: 700, color: small, align: 'center' }));
        } else if (K === 'genres') {
            kicker('Your top genres');
            const top = rep.genres.slice(0, 5), max = top[0].n, sum = rep.genres.reduce((t, g) => t + g.n, 0);
            top.forEach((g, i) => reveal(c, p, i + 1, () => {
                const y0 = 500 + i * 230, w = (W - PAD * 2) * Math.max(0.18, g.n / max) * ease(p * 1.2);
                c.fillStyle = i === 0 ? pal.accent : rgba(pal.accent, 0.55 - i * 0.07); roundRect(c, PAD, y0, w, 150, classic ? 0 : 28); c.fill();
                text(c, g.name, PAD + 36, y0 + 36, { size: 56, weight: heavy, color: i === 0 ? pal.ink : fg, max: w - 60, lines: 1 });
                text(c, `${Math.round(g.n / sum * 100)}%`, W - PAD, y0 + 170, { size: 34, weight: 700, color: sub, align: 'right', max: 200 });
            }, 30));
        } else if (K === 'age') {
            kicker('Your listening age');
            reveal(c, p, 1, () => text(c, String(Math.round(rep.listeningAge * ease(p * 1.1))), PAD, 560, { size: 560, weight: 900, color: pal.accent, ls: -18, max: W - PAD * 2 }));
            reveal(c, p, 2, () => text(c, `Much of your music comes from around ${rep.era}.`, PAD, 1240, { size: 70, weight: heavy, color: fg, lines: 3 }));
        } else if (K === 'clock') {
            kicker('When you listen');
            reveal(c, p, 1, () => text(c, hourLabel(rep.peakHour), PAD, 470, { size: 250, weight: 900, color: pal.accent, ls: -8, max: W - PAD * 2 }));
            reveal(c, p, 2, () => text(c, 'is your peak hour.', PAD, 760, { size: 70, weight: heavy, color: fg }));
            reveal(c, p, 3, () => {
                const max = Math.max(...rep.hours, 1), bw = (W - PAD * 2) / 24, base = 1330;
                rep.hours.forEach((v, h) => { const bh = Math.max(10, (v / max) * 360 * ease(p * 1.2)); c.fillStyle = h === rep.peakHour ? pal.accent : rgba(fg, 0.28); roundRect(c, PAD + h * bw + 3, base - bh, bw - 6, bh, classic ? 0 : 8); c.fill(); });
                [0, 6, 12, 18].forEach(h => text(c, hourLabel(h), PAD + h * bw, base + 20, { size: 28, weight: 600, color: sub, max: 120 }));
            });
            reveal(c, p, 4, () => text(c, `${fmt(rep.activeDays)} active days · longest streak ${fmt(rep.streak)} day${rep.streak === 1 ? '' : 's'}`, PAD, 1520, { size: 44, weight: 700, color: fg, lines: 2 }));
        } else if (K === 'status') {
            kicker('Your Sound Status');
            reveal(c, p, 1, () => text(c, rep.status.name, PAD, 600, { size: 190, weight: 900, color: pal.accent, lines: 3, lh: 0.98, ls: -4 }));
            reveal(c, p, 2, () => text(c, rep.status.line, PAD, 1260, { size: 62, weight: 700, color: fg, lines: 4, lh: 1.14 }));
        } else if (K === 'book') {
            kicker('Your year as a book');
            reveal(c, p, 1, () => {
                const bx = (W - 640) / 2, by = 470, bwid = 640, bh = 960;
                c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 50; c.shadowOffsetY = 26; c.fillStyle = pal.accent; roundRect(c, bx, by, bwid, bh, classic ? 6 : 26); c.fill(); c.restore();
                c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(bx + 36, by, 12, bh);
                c.strokeStyle = rgba(pal.ink, 0.6); c.lineWidth = 6; roundRect(c, bx + 80, by + 56, bwid - 136, bh - 112, 10); c.stroke();
                text(c, rep.book, bx + bwid / 2 + 20, by + 220, { size: 92, weight: 900, color: pal.ink, align: 'center', max: bwid - 220, lines: 6, lh: 1.04 });
                text(c, `A ${rep.year} Mujic Original`, bx + bwid / 2 + 20, by + bh - 130, { size: 32, weight: 700, color: rgba(pal.ink, 0.8), align: 'center', max: bwid - 200 });
            });
        } else if (K === 'card') {
            const a = rep.artists[slide.rank]; kicker(`Top artist trading card · #${slide.rank + 1}`);
            reveal(c, p, 1, () => {
                const cw = 760, ch = 1130, cx = (W - cw) / 2, cy = 440; const tilt = Math.sin(t * 0.8) * (style.animated ? 0.012 : 0);
                c.save(); c.translate(W / 2, cy + ch / 2); c.rotate(-0.025 + tilt); c.translate(-W / 2, -(cy + ch / 2));
                c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 60; c.shadowOffsetY = 30;
                const gold = c.createLinearGradient(cx, cy, cx + cw, cy + ch); gold.addColorStop(0, pal.accent); gold.addColorStop(0.5, rgba(pal.fg, 0.95)); gold.addColorStop(1, pal.accent);
                c.fillStyle = gold; roundRect(c, cx, cy, cw, ch, classic ? 14 : 48); c.fill(); c.shadowColor = 'transparent';
                c.fillStyle = pal.bg[1] === pal.bg[0] ? pal.ink : pal.bg[1]; roundRect(c, cx + 22, cy + 22, cw - 44, ch - 44, classic ? 8 : 32); c.fill();
                drawArt(c, art(`artist:${slide.rank}`), cx + 52, cy + 52, cw - 104, 560, classic ? 4 : 22, a.name, pal);
                text(c, a.name, cx + 56, cy + 650, { size: 74, weight: 900, color: pal.fg === pal.ink ? '#fff' : (isLight({ bg: [pal.bg[1] === pal.bg[0] ? pal.ink : pal.bg[1]] }) ? '#111' : '#fff'), max: cw - 112, lines: 2 });
                const lite = !isLight({ bg: [pal.bg[1] === pal.bg[0] ? pal.ink : pal.bg[1]] });
                const stats = [['Plays', fmt(a.n)], ['Minutes', a.minutes ? fmt(a.minutes) : '—'], ['Songs', fmt(a.songCount || 0)]];
                stats.forEach(([k, v], i) => { const x = cx + 56 + i * 220; text(c, v, x, cy + 810, { size: 58, weight: 900, color: pal.accent, max: 200 }); text(c, k, x, cy + 880, { size: 28, weight: 600, color: lite ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.6)', max: 200 }); });
                if (a.topSong) text(c, `Top song · ${a.topSong}`, cx + 56, cy + 970, { size: 34, weight: 700, color: lite ? 'rgba(255,255,255,.85)' : 'rgba(0,0,0,.8)', max: cw - 112, lines: 2 });
                c.restore();
            }, 80);
        } else if (K === 'summary') {
            reveal(c, p, 0, () => text(c, `Your ${rep.year} in music`, PAD, 330, { size: 92, weight: 900, color: fg, lines: 2, ls: -2 }));
            const col = (title, items, x, key) => { text(c, title, x, 590, { size: 34, weight: 800, color: sub, upper: true, ls: 2, max: 440 });
                items.slice(0, 5).forEach((it, i) => reveal(c, p, i + 1, () => { const y0 = 660 + i * 142; drawArt(c, art(`${key}:${i}`), x, y0, 108, 108, key === 'artist' ? 54 : classic ? 0 : 14, it.name || it.t, pal); text(c, it.name || it.t, x + 128, y0 + 6, { size: 36, weight: 800, color: fg, max: 310, lines: 2, lh: 1.05 }); if (key === 'song') text(c, it.a, x + 128, y0 + 78, { size: 26, weight: 600, color: sub, max: 310 }); }, 24)); };
            col('Top artists', rep.artists, PAD, 'artist'); col('Top songs', rep.songs, PAD + 490, 'song');
            reveal(c, p, 6, () => {
                const y0 = 1430; const cells = [[fmt(rep.minutes), 'minutes listened'], [rep.genres[0]?.name || rep.albums[0]?.name || '—', rep.genres[0] ? 'top genre' : 'top album']];
                cells.forEach(([v, k], i) => { const x = PAD + i * 490; text(c, v, x, y0, { size: i ? 64 : 112, weight: 900, color: i ? small : pal.accent, max: 440, lines: 1 }); text(c, k, x, y0 + (i ? 80 : 124), { size: 32, weight: 700, color: sub, max: 440 }); });
                text(c, `${rep.status.name} · ${rep.book}`, PAD, 1650, { size: 36, weight: 700, color: fg, lines: 2, max: W - PAD * 2 });
            });
        }

        // footer
        c.globalAlpha = 0.85;
        text(c, rep.sample ? 'SAMPLE DATA · Made with Mujic' : `Made with Mujic · ${SITE}`, W / 2, 1822, { size: 28, weight: 600, color: sub, align: 'center', max: W - PAD * 2 });
        c.globalAlpha = 1; c.restore();
    }

    /* ------------------------------------------------------------------ images */
    const imgCache = new Map();
    function loadImage(src) {
        return new Promise(resolve => {
            const img = new Image(); let done = false; const finish = v => { if (done) return; done = true; clearTimeout(timer); resolve(v); };
            const timer = setTimeout(() => finish(null), 2500); img.decoding = 'async';
            try { if (new URL(src, location.href).origin !== location.origin && !/^(?:blob:|data:)/i.test(src)) img.crossOrigin = 'anonymous'; } catch (_) {}
            img.onload = () => finish(img.naturalWidth > 1 ? img : null); img.onerror = () => finish(null); img.src = src;
        });
    }
    async function resolveArt(item, title) {
        try {
            if (item.aid) { const u = await ArtworkCache.getUrl(item.aid, title); if (u && !/^data:image\/svg/.test(u)) { const i = await loadImage(u); if (i) return i; } }
            if (item.img) return await loadImage(item.img);
        } catch (_) {}
        return null;
    }
    function artTargets(rep) {
        const out = [];
        if (rep.first) out.push(['first', rep.first, rep.first.t]);
        rep.songs.slice(0, 5).forEach((s, i) => out.push([`song:${i}`, s, s.t]));
        rep.artists.slice(0, 5).forEach((a, i) => out.push([`artist:${i}`, a, a.name]));
        rep.albums.slice(0, 5).forEach((a, i) => out.push([`album:${i}`, a, a.name]));
        return out;
    }
    async function preloadArt(rep, onProgress) {
        imgCache.clear(); const queue = artTargets(rep);
        await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const [key, item, title] = queue.shift(); const img = await resolveArt(item, title); if (img) { imgCache.set(key, img); onProgress?.(); } } }));
    }

    /* ------------------------------------------------------------------ audio reactivity */
    let freq = null, smooth = 0;
    function audioNow(t) {
        try {
            const an = window.AudioAdapter?.analyser;
            if (an && State.isPlaying && !reduceMotion()) {
                if (!freq || freq.length !== an.frequencyBinCount) freq = new Uint8Array(an.frequencyBinCount);
                an.getByteFrequencyData(freq);
                let bass = 0; for (let i = 0; i < 8; i++) bass += freq[i]; smooth += (bass / 8 / 255 - smooth) * 0.25;
                return { level: smooth, bins: freq };
            }
        } catch (_) {}
        return { level: 0.12 + 0.08 * Math.sin(t * 1.4), bins: null };
    }

    /* ------------------------------------------------------------------ viewer state */
    const V = { open: false, rep: null, slides: [], idx: 0, style: 'contour', year: 0, raf: 0, t0: 0, slideStart: 0, elapsed: 0, paused: false, holdPause: false, canvas: null, c: null, lastDraw: 0, returnFocus: null, pickerOpen: false, keyHandler: null, fontsReady: null, scale: 0.5 };

    function ensureFonts() {
        if (V.fontsReady) return V.fontsReady;
        if (!document.querySelector('link[data-wrapped-font]')) {
            const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.wrappedFont = '1';
            l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@600;700;800;900&display=swap'; document.head.appendChild(l);
        }
        V.fontsReady = Promise.race([Promise.all(['600', '700', '800', '900'].map(w => document.fonts?.load(`${w} 40px Inter`).catch(() => null))), new Promise(r => setTimeout(r, 2000))]);
        return V.fontsReady;
    }

    function html() {
        return `
        <div class="wrapped-shell">
            <div class="wrapped-stage" id="wrapped-stage">
                <canvas id="wrapped-canvas" class="wrapped-canvas" role="img" aria-label="Your Wrapped"></canvas>
                <div class="wrapped-progress" id="wrapped-progress" aria-hidden="true"></div>
                <div class="wrapped-topbar">
                    <button type="button" class="wrapped-btn" data-wrapped="pause" aria-label="Pause story"><span class="material-symbols-rounded">pause</span></button>
                    <span class="wrapped-spacer"></span>
                    <button type="button" class="wrapped-btn" data-wrapped="style" aria-label="Choose style"><span class="material-symbols-rounded">palette</span></button>
                    <button type="button" class="wrapped-btn" data-wrapped="save" aria-label="Save this card as an image"><span class="material-symbols-rounded">download</span></button>
                    <button type="button" class="wrapped-btn wrapped-btn-primary" data-wrapped="share" aria-label="Share this card"><span class="material-symbols-rounded">ios_share</span></button>
                    <button type="button" class="wrapped-btn" data-wrapped="close" aria-label="Close Wrapped"><span class="material-symbols-rounded">close</span></button>
                </div>
                <div class="wrapped-tap" id="wrapped-tap"></div>
                <div class="wrapped-empty" id="wrapped-empty" hidden>
                    <div class="wrapped-empty-card">
                        <h2>Your Wrapped is warming up</h2>
                        <p>Play a few songs and your year in music will appear here — top songs, artists, listening clock, trading cards and more. It works for your own library and for streaming.</p>
                        <button type="button" class="btn btn-primary" data-wrapped="sample">Preview with sample data</button>
                        <button type="button" class="btn" data-wrapped="close">Close</button>
                    </div>
                </div>
                <div class="wrapped-picker" id="wrapped-picker" hidden role="group" aria-label="Choose a Wrapped style">
                    <div class="wrapped-picker-head"><strong>Choose your style</strong><button type="button" class="wrapped-btn wrapped-btn-small" data-wrapped="style-close" aria-label="Close style picker"><span class="material-symbols-rounded">close</span></button></div>
                    <div class="wrapped-years" id="wrapped-years"></div>
                    <div class="wrapped-styles" id="wrapped-styles"></div>
                    <p class="wrapped-legal">Fan-made recreation of the Spotify Wrapped look, built into Mujic. Not affiliated with or endorsed by Spotify. Spotify and its logo are trademarks of Spotify AB.</p>
                </div>
                <div class="wrapped-sr" id="wrapped-live" aria-live="polite"></div>
            </div>
        </div>`;
    }
    function ensureOverlay() {
        let o = byId('wrapped-overlay'); if (o) return o;
        o = document.createElement('div'); o.id = 'wrapped-overlay'; o.className = 'wrapped-overlay'; o.hidden = true;
        o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Your Wrapped'); o.innerHTML = html();
        document.body.appendChild(o);
        V.canvas = byId('wrapped-canvas'); V.c = V.canvas.getContext('2d');
        o.addEventListener('click', e => {
            const b = e.target.closest('[data-wrapped]'); if (!b) return;
            const a = b.dataset.wrapped;
            if (a === 'close') close(); else if (a === 'pause') togglePause(); else if (a === 'style') togglePicker(true); else if (a === 'style-close') togglePicker(false);
            else if (a === 'share') shareCurrent(); else if (a === 'save') saveCurrent(); else if (a === 'sample') startSample();
            else if (a === 'pick-style') setStyle(b.dataset.style); else if (a === 'pick-year') setYear(Number(b.dataset.year));
        });
        wireTap(); new ResizeObserver(() => sizeCanvas()).observe(byId('wrapped-stage'));
        return o;
    }
    function sizeCanvas() {
        if (!V.canvas) return; const r = V.canvas.getBoundingClientRect(); if (!r.width) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2); const w = Math.min(W, Math.round(r.width * dpr));
        if (V.canvas.width !== w) { V.canvas.width = w; V.canvas.height = Math.round(w * H / W); }
        V.scale = V.canvas.width / W; draw(true);
    }

    /* ------------------------------------------------------------------ rendering loop */
    function currentStyle() { return STYLES[V.style] || STYLES.contour; }
    function draw(force) {
        if (!V.open || !V.c || !V.slides.length) return;
        const now = performance.now(), slide = V.slides[V.idx]; if (!slide) return;
        const motion = !reduceMotion(); const t = (now - V.t0) / 1000;
        const p = motion ? clamp((now - V.slideStart) / 1100) : 1;
        drawSlide(V.c, slide, V.rep, currentStyle(), { t: motion ? t : 2.4, p, audio: motion ? audioNow(t) : { level: 0.1, bins: null }, imgs: imgCache, scale: V.scale });
        V.lastDraw = now;
    }
    function frame(now) {
        if (!V.open) return; V.raf = requestAnimationFrame(frame);
        if (V.pickerOpen && !V.paused) { /* keep the story visually alive behind the sheet but do not advance */ }
        const slide = V.slides[V.idx]; if (!slide) return;
        if (!V.paused && !V.holdPause && !V.pickerOpen && !V.empty) { V.elapsed += now - (V.lastTick || now); }
        V.lastTick = now;
        const animating = (currentStyle().animated && !reduceMotion()) || now - V.slideStart < 1200;
        if (animating && now - V.lastDraw >= 33) draw();
        const seg = byId('wrapped-progress')?.children[V.idx]?.firstElementChild;
        if (seg) seg.style.transform = `scaleX(${clamp(V.elapsed / slide.dur)})`;
        if (V.elapsed >= slide.dur) { if (V.idx < V.slides.length - 1) goTo(V.idx + 1); else { V.elapsed = slide.dur; } }
    }
    function buildProgress() {
        const el = byId('wrapped-progress'); el.innerHTML = V.slides.map(() => '<span><i></i></span>').join('');
        el.style.setProperty('--segs', V.slides.length);
    }
    function goTo(i) {
        i = clamp(i, 0, V.slides.length - 1, 0); V.idx = i; V.elapsed = 0; V.slideStart = performance.now();
        [...byId('wrapped-progress').children].forEach((s, k) => { s.firstElementChild.style.transform = `scaleX(${k < i ? 1 : 0})`; });
        const slide = V.slides[i]; V.canvas.setAttribute('aria-label', slide.alt); byId('wrapped-live').textContent = slide.alt; draw(true);
    }
    function togglePause(force) {
        V.paused = typeof force === 'boolean' ? force : !V.paused;
        const b = document.querySelector('[data-wrapped="pause"]'); if (b) { b.setAttribute('aria-label', V.paused ? 'Resume story' : 'Pause story'); b.firstElementChild.textContent = V.paused ? 'play_arrow' : 'pause'; }
    }
    function wireTap() {
        const tap = byId('wrapped-tap'); let down = 0, sx = 0, sy = 0, moved = false, holdTimer = 0;
        tap.addEventListener('pointerdown', e => { down = performance.now(); sx = e.clientX; sy = e.clientY; moved = false; tap.setPointerCapture?.(e.pointerId); holdTimer = setTimeout(() => { V.holdPause = true; }, 220); });
        tap.addEventListener('pointermove', e => { if (Math.abs(e.clientX - sx) > 14 || Math.abs(e.clientY - sy) > 14) moved = true; });
        const end = e => {
            clearTimeout(holdTimer); const wasHold = V.holdPause; V.holdPause = false; if (!down) return; down = 0;
            const dy = e.clientY - sy; if (dy > 130 && Math.abs(e.clientX - sx) < 90) { close(); return; }
            if (moved || wasHold || e.type === 'pointercancel') return;
            const r = tap.getBoundingClientRect(); const left = (e.clientX - r.left) < r.width * 0.32;
            if (V.pickerOpen) { togglePicker(false); return; }
            if (left) goTo(V.idx - 1); else if (V.idx < V.slides.length - 1) goTo(V.idx + 1);
        };
        tap.addEventListener('pointerup', end); tap.addEventListener('pointercancel', end);
    }

    /* ------------------------------------------------------------------ style + year picker */
    function togglePicker(on) {
        V.pickerOpen = on; const pk = byId('wrapped-picker'); pk.hidden = !on;
        if (on) { renderPicker(); pk.querySelector('button[data-wrapped="pick-style"]')?.focus({ preventScroll: true }); }
    }
    function renderPicker() {
        const years = WrappedLog.years(); const yrEl = byId('wrapped-years');
        yrEl.innerHTML = !V.rep?.sample && years.length > 1 ? years.map(y => `<button type="button" class="wrapped-chip" data-wrapped="pick-year" data-year="${y}" aria-pressed="${y === V.year}">${y}</button>`).join('') : '';
        byId('wrapped-styles').innerHTML = WrappedLog.STYLES.map(id => { const s = STYLES[id]; return `<button type="button" class="wrapped-style" data-wrapped="pick-style" data-style="${id}" aria-pressed="${id === V.style}"><canvas width="144" height="256" data-thumb="${id}" aria-hidden="true"></canvas><span class="wrapped-style-name">${s.name}<em>${s.tag}</em></span><span class="wrapped-style-blurb">${s.blurb}</span></button>`; }).join('');
        const slide = V.slides[V.idx];
        byId('wrapped-styles').querySelectorAll('canvas[data-thumb]').forEach(cv => {
            const cc = cv.getContext('2d'); drawSlide(cc, slide, V.rep, STYLES[cv.dataset.thumb], { t: 2.4, p: 1, audio: { level: 0.1, bins: null }, imgs: imgCache, scale: cv.width / W });
        });
    }
    function setStyle(id) {
        if (!STYLES[id]) return; V.style = id; WrappedLog.setPrefs({ style: id }); renderPicker(); draw(true);
        const sel = document.querySelector('select[data-wrapped-pref="style"]'); if (sel) sel.value = id;
        UI.showToast?.(`${STYLES[id].name} style`, 'palette');
    }
    async function setYear(year) {
        if (!year || year === V.year) return; WrappedLog.setPrefs({ year }); await load(year, false); togglePicker(false);
    }

    /* ------------------------------------------------------------------ share / save */
    async function renderBlob(index) {
        await ensureFonts();
        const [w, b] = await Promise.all([loadLogo(false), loadLogo(true)]); logos.white = w; logos.black = b;
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const slide = V.slides[index];
        drawSlide(cv.getContext('2d'), slide, V.rep, currentStyle(), { t: 2.4 + slide.index * 0.7, p: 1, audio: { level: 0.14, bins: null }, imgs: imgCache, scale: 1 });
        return new Promise(res => cv.toBlob(bl => res(bl), 'image/png'));
    }
    const fileName = index => `mujic-wrapped-${V.rep.year}-${V.slides[index].kind}${V.slides[index].kind === 'card' ? '-' + (V.slides[index].rank + 1) : ''}.png`;
    function shareText() {
        const r = V.rep; const bits = [`My ${r.year} Wrapped on Mujic`, `${fmt(r.minutes)} minutes`];
        if (r.artists[0]) bits.push(`top artist ${r.artists[0].name}`); if (r.songs[0]) bits.push(`top song ${r.songs[0].t}`);
        return `${bits.join(' · ')}\nhttps://${SITE}/`;
    }
    function download(blob, name) {
        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
    async function saveCurrent() {
        togglePause(true);
        try { const blob = await renderBlob(V.idx); if (!blob) throw new Error('empty'); download(blob, fileName(V.idx)); UI.showToast('Card saved as an image.', 'check_circle'); }
        catch (e) { console.warn('[Mujic] wrapped save failed', e); UI.showToast('Could not save this card. Try again.', 'error'); }
    }
    async function shareCurrent() {
        togglePause(true);
        try {
            const blob = await renderBlob(V.idx); if (!blob) throw new Error('empty');
            const file = new File([blob], fileName(V.idx), { type: 'image/png' });
            if (navigator.share && navigator.canShare?.({ files: [file] })) { await navigator.share({ title: `My ${V.rep.year} Wrapped — Mujic`, text: shareText(), files: [file] }); return; }
            download(blob, file.name);
            try { await navigator.clipboard?.writeText(shareText()); UI.showToast('Sharing isn’t available here, so the card was saved and the caption copied.', 'info'); }
            catch (_) { UI.showToast('Sharing isn’t available here, so the card was saved instead.', 'info'); }
        } catch (e) { if (e?.name === 'AbortError') return; console.warn('[Mujic] wrapped share failed', e); UI.showToast('Could not share this card. Try again.', 'error'); }
    }

    /* ------------------------------------------------------------------ open / load / close */
    async function load(year, sample) {
        const rep = sample ? buildReport(year, sampleYear(year)) : buildReport(year);
        V.empty = !rep || rep.plays < MIN_PLAYS; byId('wrapped-empty').hidden = !V.empty;
        if (V.empty) { V.rep = null; V.slides = []; byId('wrapped-progress').innerHTML = ''; V.c.clearRect(0, 0, V.canvas.width, V.canvas.height); return; }
        V.rep = rep; V.year = year; V.slides = buildSlides(rep); buildProgress();
        const [w, b] = await Promise.all([loadLogo(false), loadLogo(true)]); logos.white = w; logos.black = b;
        V.t0 = performance.now(); goTo(0); preloadArt(rep, () => draw(true));
    }
    async function startSample() { await load(new Date().getFullYear(), true); }
    async function open() {
        const overlay = ensureOverlay(); V.returnFocus = document.activeElement;
        try { await StorageAdapter.getAllPlayHistory().then(ev => WrappedLog.backfillOffline(ev, id => State.library.find(t => t.id === id))); } catch (e) { Utils.warn(e); }
        await ensureFonts();
        const years = WrappedLog.years(); const prefs = WrappedLog.prefs();
        const nowYear = new Date().getFullYear(); const ready = years.filter(y => WrappedLog.get().years[y].plays >= MIN_PLAYS);
        const year = ready.includes(prefs.year) ? prefs.year : (ready.includes(nowYear) ? nowYear : (ready[0] || nowYear));
        V.style = prefs.style; V.open = true; V.paused = false; V.holdPause = false; V.pickerOpen = false; byId('wrapped-picker').hidden = true;
        togglePause(false); overlay.hidden = false; document.body.classList.add('wrapped-open'); UI.closeSheets?.(true);
        V.keyHandler = onKey; window.addEventListener('keydown', V.keyHandler, true);
        requestAnimationFrame(() => { sizeCanvas(); });
        await load(year, false); sizeCanvas();
        V.lastTick = performance.now(); cancelAnimationFrame(V.raf); V.raf = requestAnimationFrame(frame);
        overlay.querySelector('[data-wrapped="close"]')?.focus({ preventScroll: true });
    }
    function close() {
        if (!V.open) return; V.open = false; cancelAnimationFrame(V.raf); const o = byId('wrapped-overlay'); if (o) o.hidden = true;
        document.body.classList.remove('wrapped-open'); window.removeEventListener('keydown', V.keyHandler, true); V.keyHandler = null;
        try { V.returnFocus?.focus?.({ preventScroll: true }); } catch (_) {}
    }
    function onKey(e) {
        if (e.key === 'Tab') return; // keep native focus handling inside the dialog
        e.stopPropagation(); // keep Mujic's global shortcuts (space, arrows, letters…) from firing underneath
        if (e.key === 'Escape') { e.preventDefault(); if (V.pickerOpen) togglePicker(false); else close(); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); if (V.idx < V.slides.length - 1) goTo(V.idx + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(V.idx - 1); }
        else if (e.key === ' ' && !/^(BUTTON|SELECT)$/.test(document.activeElement?.tagName)) { e.preventDefault(); togglePause(); }
        else if (/^[Ee]nter$/.test(e.key) && /^BUTTON$/.test(document.activeElement?.tagName)) { /* let the focused button activate */ e.stopPropagation(); }
    }

    window.Wrapped = { open, close, goTo, setStyle, buildReport, STYLES, _drawSlide: drawSlide, _buildSlides: buildSlides, _sampleYear: sampleYear, _preload: preloadArt, _logos: logos, _loadLogo: loadLogo };
})();
