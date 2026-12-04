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
            id: 'contour', name: 'Contour', tag: '2026', blurb: 'The 2026 look: dark, grainy, liquid contour art coloured by your top song.', animated: true, grain: 0.16,
            palettes: [
                { bg: ['#0d0b16', '#0d0b16'], fg: '#ffffff', sub: '#c4bfe0', accent: '#f98a6f', line: '#a3a3ff', ink: '#0d0b16', ramp: ['#ff7a45', '#ff3d9a', '#8a5bff', '#2f8cff', '#2ee6c5', '#b6ff4d'] },
                { bg: ['#0a120e', '#0a120e'], fg: '#f4fff0', sub: '#b4dcbd', accent: '#d4f26b', line: '#1ed760', ink: '#0a120e', ramp: ['#c8ff4d', '#1ed760', '#2ee6c5', '#2f8cff', '#8a5bff', '#ff3d9a'] },
                { bg: ['#160a12', '#160a12'], fg: '#fff4f8', sub: '#f0bad0', accent: '#ff8a73', line: '#ff5fa2', ink: '#160a12', ramp: ['#ff5fa2', '#ff7a45', '#ffd35c', '#b6ff4d', '#2ee6c5', '#8a5bff'] },
                { bg: ['#0a0f1d', '#0a0f1d'], fg: '#f0f6ff', sub: '#b2c4f2', accent: '#a3a3ff', line: '#58c8ff', ink: '#0a0f1d', ramp: ['#58c8ff', '#6c7bff', '#c25bff', '#ff5fa2', '#ffb35c', '#e7f6ff'] },
                { bg: ['#14100a', '#14100a'], fg: '#fff7ec', sub: '#e8cba2', accent: '#ffb35c', line: '#ff7a45', ink: '#14100a', ramp: ['#ff7a45', '#ffd35c', '#b6ff4d', '#2ee6c5', '#2f8cff', '#ff3d9a'] }
            ]
        },
        mixtape: {
            id: 'mixtape', grain: 0.14, name: 'Mixtape', tag: '2025', blurb: 'A visual mixtape: paper, tape and bold type.', animated: true,
            palettes: [
                { bg: ['#f3efe2', '#f3efe2'], fg: '#0f6b34', sub: '#4d7a5c', accent: '#1ed760', line: '#0f6b34', ink: '#06210f' },
                { bg: ['#101010', '#101010'], fg: '#d8ff6a', sub: '#a8c85a', accent: '#d8ff6a', line: '#3a4a12', ink: '#101010' },
                { bg: ['#ff5a3c', '#ff5a3c'], fg: '#fff1e4', sub: '#ffd2bd', accent: '#fff1e4', line: '#c8381d', ink: '#3b0f05' },
                { bg: ['#b9a4ff', '#b9a4ff'], fg: '#1c0f4d', sub: '#4a3a8f', accent: '#1c0f4d', line: '#8f78f0', ink: '#efe9ff' },
                { bg: ['#ffd8e6', '#ffd8e6'], fg: '#7a0b3a', sub: '#a8436f', accent: '#e8175d', line: '#f29bbb', ink: '#fff0f5' }
            ]
        },
        volume: {
            id: 'volume', grain: 0.11, name: 'Full Volume', tag: '2024', blurb: 'Loud colour, glowing blobs and live equaliser bars.', animated: true,
            palettes: [
                { bg: ['#12010a', '#2a0420'], fg: '#ffffff', sub: '#ffb3dc', accent: '#ff4fa3', line: '#ff8a3d', ink: '#1a0212' },
                { bg: ['#0a0126', '#1c0a5e'], fg: '#ffffff', sub: '#c7b8ff', accent: '#8f6bff', line: '#3de0ff', ink: '#0a0126' },
                { bg: ['#021a0e', '#05381d'], fg: '#ffffff', sub: '#a6f5c4', accent: '#1ed760', line: '#d8ff3d', ink: '#021a0e' },
                { bg: ['#1c0600', '#401200'], fg: '#ffffff', sub: '#ffc9a1', accent: '#ff7a2f', line: '#ffd23d', ink: '#1c0600' },
                { bg: ['#00182a', '#003a5e'], fg: '#ffffff', sub: '#a9dcff', accent: '#3db8ff', line: '#ff4fa3', ink: '#00182a' }
            ]
        },
        classic: {
            id: 'classic', grain: 0.08, name: 'Classic', tag: '2020–21', blurb: 'Flat duotone colour with big geometric shapes.', animated: false,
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

    const HEAD_FAMILY = `Figtree,"Plus Jakarta Sans","Circular Std","Spotify Mix",Inter,"Helvetica Neue",Arial,system-ui,sans-serif`;
    const headState = { ok: false };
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
        const { size = 48, weight = 800, color = '#fff', align = 'left', max: maxIn = W - PAD * 2, lines = 1, lh = 1.08, alpha = 1, upper = false, minScale = 0.5, ls = 0, family = FONT_STACK, sq = 1, stroke = null, fillStyle = null } = o;
        let max = maxIn / sq;
        c.save(); if (sq !== 1) { c.translate(x, 0); c.scale(sq, 1); x = 0; }
        let s = upper ? String(str).toUpperCase() : String(str);
        let fs = size, rows;
        for (;;) {
            setFont(c, fs, weight, family);
            try { c.letterSpacing = `${ls}px`; } catch (_) {}
            rows = wrap(c, s, max);
            const widest = Math.max(...rows.map(r => c.measureText(r).width));
            if ((rows.length <= lines && widest <= max) || fs <= size * minScale) break;
            fs -= 2;
        }
        if (rows.length > lines) { rows = rows.slice(0, lines); let last = rows[lines - 1]; while (last.length > 1 && c.measureText(last + '…').width > max) last = last.slice(0, -1); rows[lines - 1] = last.replace(/[\s.,;:!-]+$/, '') + '…'; }
        c.save(); c.globalAlpha *= alpha; c.fillStyle = fillStyle ? fillStyle(rows, fs, x, y) : color; c.textAlign = align; c.textBaseline = 'alphabetic';
        if (stroke) { c.lineJoin = 'round'; c.lineWidth = stroke.w; c.strokeStyle = stroke.color; }
        rows.forEach((r, i) => { const yy = y + fs * 0.82 + i * fs * lh; if (stroke) c.strokeText(r, x, yy); if (!stroke || !stroke.only) c.fillText(r, x, yy); });
        c.restore();
        try { c.letterSpacing = '0px'; } catch (_) {}
        c.restore();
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
    const mix = (a, b, t) => { const pa = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(a), pb = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(b); if (!pa || !pb) return b; const v = i => Math.round(parseInt(pa[i], 16) + (parseInt(pb[i], 16) - parseInt(pa[i], 16)) * clamp(t)).toString(16).padStart(2, '0'); return `#${v(1)}${v(2)}${v(3)}`; };
    const rampAt = (ramp, u) => { const x = clamp(u) * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(x)); return mix(ramp[i], ramp[i + 1], x - i); };
    const hsl2hex = (h, s, l) => { h = ((h % 360) + 360) % 360; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return '#' + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); };
    const FLUID_DEFAULT = ['#ff7a45', '#ff3d9a', '#8a5bff', '#2f8cff', '#2ee6c5', '#b6ff4d'];

    let noiseTile = null;
    function noise() {
        if (noiseTile) return noiseTile;
        const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'), img = g.createImageData(512, 512), rd = rng(1337);
        for (let i = 0; i < img.data.length; i += 4) { const v = Math.floor(rd() * 256); img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
        g.putImageData(img, 0, 0); return (noiseTile = cv);
    }
    /* Film grain + vignette — the printed-poster texture of the 2026 look. Drawn into the background layer only. */
    function finish(c, pal, style, t, animated) {
        const dark = !isLight(pal);
        const vg = c.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, dark ? 'rgba(0,0,0,.42)' : 'rgba(40,20,0,.16)');
        c.fillStyle = vg; c.fillRect(0, 0, W, H);
        const pat = c.createPattern(noise(), 'repeat'); if (!pat) return;
        const jx = animated ? (Math.floor(t * 12) * 97) % 512 : 0, jy = animated ? (Math.floor(t * 12) * 61) % 512 : 0;
        try { pat.setTransform(new DOMMatrix().translate(jx, jy).scale(2)); } catch (_) {}
        c.save(); c.globalAlpha = style.grain || 0.1; c.fillStyle = pat; c.fillRect(0, 0, W, H); c.restore();
    }
    const MONO = `ui-monospace,"SF Mono",Menlo,Consolas,"Roboto Mono",monospace`;
    function coords(seed) { const r = rng(seed * 7 + 1); const la = 8 + r() * 52, lo = 5 + r() * 160; return `${la.toFixed(3)}°N  ${lo.toFixed(3)}°${r() > 0.5 ? 'E' : 'W'}`; }
    /* Soft drop shadow without shadowBlur (which is very slow on phones): a few stacked translucent shapes. */
    function fakeShadow(c, x, y, w, h, r, spread = 34, alpha = 0.3, dy = 22) {
        c.save();
        for (let i = 5; i >= 1; i--) { const g = spread * i / 5; c.fillStyle = `rgba(0,0,0,${(alpha / 5).toFixed(3)})`; roundRect(c, x - g, y - g + dy, w + g * 2, h + g * 2, r + g); c.fill(); }
        c.restore();
    }
    function fakeShadowCircle(c, cx, cy, rad, spread = 34, alpha = 0.3, dy = 22) {
        c.save(); for (let i = 5; i >= 1; i--) { c.fillStyle = `rgba(0,0,0,${(alpha / 5).toFixed(3)})`; c.beginPath(); c.arc(cx, cy + dy, rad + spread * i / 5, 0, Math.PI * 2); c.fill(); } c.restore();
    }

    /* ---- artwork-driven colour: the card background follows the song/artist the card is about ---- */
    const artState = new Map(); // key -> { img, theme, wall }
    function dominant(img) {
        try {
            const cv = document.createElement('canvas'); cv.width = cv.height = 24; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 24, 24);
            const d = g.getImageData(0, 0, 24, 24).data, bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
            for (let i = 0; i < d.length; i += 4) {
                const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, dl = mx - mn;
                if (dl < 0.08 || l < 0.1 || l > 0.93) continue; const s = dl / (1 - Math.abs(2 * l - 1));
                let h = mx === r ? ((gg - b) / dl) % 6 : mx === gg ? (b - r) / dl + 2 : (r - gg) / dl + 4; h = ((h * 60) + 360) % 360;
                const w = s * (1 - Math.abs(l - 0.5)) + 0.05, bn = bins[Math.floor(h / 30) % 12]; bn.w += w; bn.r += d[i] * w; bn.g += d[i + 1] * w; bn.b += d[i + 2] * w;
            }
            const order = bins.map((b, i) => ({ ...b, i })).filter(b => b.w > 0).sort((a, b) => b.w - a.w); if (!order.length) return null;
            const hueOf = b => { const r = b.r / b.w / 255, g = b.g / b.w / 255, bl = b.b / b.w / 255, mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), dl = mx - mn || 1e-6; let h = mx === r ? ((g - bl) / dl) % 6 : mx === g ? (bl - r) / dl + 2 : (r - g) / dl + 4; return ((h * 60) + 360) % 360; };
            const picks = []; for (const b of order) { const h = hueOf(b); if (picks.every(p => Math.min(Math.abs(p.h - h), 360 - Math.abs(p.h - h)) >= 45)) picks.push({ h, w: b.w }); if (picks.length === 3) break; }
            while (picks.length < 3) picks.push({ h: picks[picks.length - 1].h + 60 + picks.length * 20 });
            const [a, b, c] = picks;
            return [hsl2hex(a.h, 0.85, 0.6), hsl2hex(b.h, 0.8, 0.62), hsl2hex(c.h, 0.78, 0.66), hsl2hex(a.h + 35, 0.9, 0.58), hsl2hex(b.h - 40, 0.85, 0.6), hsl2hex(c.h + 50, 0.8, 0.7)];
        } catch (_) { return null; } // cross-origin art that is not CORS-readable: fall back to the preset colours
    }
    function blurred(img) { // two-step downscale/upscale = a very cheap, smooth blur
        const a = document.createElement('canvas'); a.width = 36; a.height = 64; const g = a.getContext('2d'); g.imageSmoothingQuality = 'high';
        const s = Math.max(36 / img.naturalWidth, 64 / img.naturalHeight); g.drawImage(img, (36 - img.naturalWidth * s) / 2, (64 - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
        const b = document.createElement('canvas'); b.width = 144; b.height = 256; const g2 = b.getContext('2d'); g2.imageSmoothingQuality = 'high'; g2.drawImage(a, 0, 0, 144, 256); return b;
    }
    function artFor(key) {
        const img = imgCache.get(key); if (!img) return null;
        let e = artState.get(key); if (e && e.img === img) return e;
        e = { img, theme: dominant(img), wall: null }; try { e.wall = blurred(img); } catch (_) {} artState.set(key, e); return e;
    }
    function wallKey(slide) {
        const k = slide.kind;
        if (k === 'first') return 'first'; if (k === 'artist1' || k === 'artists') return 'artist:0'; if (k === 'card') return `artist:${slide.rank}`; return 'song:0';
    }
    const ART_STYLES = new Set(['contour', 'volume']);
    function palFor(style, slide) {
        const base = style.palettes[(slide.index + (String(slide.kind).startsWith('share') ? 1 : 0)) % style.palettes.length];
        if (!ART_STYLES.has(style.id)) return base;
        let e = artFor(wallKey(slide)); if (!e && wallKey(slide) !== 'song:0') e = artFor('song:0'); if (!e) return base;
        const pal = { ...base, wall: e.wall };
        if (e.theme) { pal.ramp = e.theme; pal.accent = e.theme[0]; pal.line = e.theme[1]; pal.sub = mix('#ffffff', e.theme[1], 0.4); pal.bg = [mix('#0b0a10', e.theme[1], 0.1), mix('#0b0a10', e.theme[1], 0.1)]; }
        return pal;
    }
    function drawWall(c, pal, alpha) {
        if (!pal.wall) return; c.save(); c.globalAlpha = alpha; c.drawImage(pal.wall, 0, 0, W, H); c.globalAlpha = 1; c.fillStyle = 'rgba(8,6,14,.5)'; c.fillRect(0, 0, W, H); c.restore();
    }

    /* ---- iridescent "liquid contour" art used on the share cards (rings warped like the 2026 artwork) ---- */
    function fluid(c, x, y, w, h, t, seed, colors, level) {
        const r = rng(seed * 13 + 5), cx = x + w * (0.3 + r() * 0.4), cy = y + h * (0.35 + r() * 0.3), f = [r() * 6, r() * 6, r() * 6], n = 24, maxR = Math.hypot(w, h) * 0.78;
        c.fillStyle = mix(colors[0], '#000000', 0.55); c.fillRect(x, y, w, h);
        for (let k = 0; k < n; k++) {
            const u = k / (n - 1), R = maxR * (1 - u * 0.97); c.beginPath();
            for (let i = 0; i <= 100; i++) {
                const a = i / 100 * Math.PI * 2, rr = R * (1 + 0.15 * Math.sin(2 * a + f[0] + t * 0.3 + u * 3) + 0.09 * Math.sin(3 * a + f[1] - t * 0.25 + u * 5) + 0.05 * Math.sin(6 * a + f[2] + t * 0.4) + level * 0.06 * Math.sin(5 * a + k));
                const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.86; i ? c.lineTo(px, py) : c.moveTo(px, py);
            }
            c.closePath(); const col = rampAt(colors, (k * 0.17) % 1); c.fillStyle = k % 2 ? mix(col, '#ffffff', 0.18) : mix(col, '#000000', 0.12); c.fill();
            c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 2; c.stroke();
        }
    }
    /* ---- 2026 intro: glowing sound-wave arcs rising from the logo, reactive to the music ---- */
    function waveArcs(c, t, audio, colors) {
        const cx = W / 2, cy = 760, n = 8, bins = audio.bins;
        for (let k = n - 1; k >= 0; k--) {
            const u = k / (n - 1), lvl = bins ? bins[Math.min(bins.length - 1, k * 2)] / 255 : audio.level * 0.9 + 0.12 * Math.sin(t * 2.1 + k);
            const half = 130 + u * 340 + lvl * 34, yy = cy - 90 - u * 470 - lvl * 26, sag = 70 + u * 60, lw = 40 - u * 18;
            const g = c.createLinearGradient(cx - half, 0, cx + half, 0); g.addColorStop(0, colors[1]); g.addColorStop(0.5, colors[0]); g.addColorStop(1, colors[1]);
            c.lineCap = 'round'; c.beginPath(); c.moveTo(cx - half, yy + sag); c.quadraticCurveTo(cx, yy - sag, cx + half, yy + sag);
            c.strokeStyle = g; c.globalAlpha = 0.16; c.lineWidth = lw * 2.6; c.stroke(); c.globalAlpha = 0.34; c.lineWidth = lw * 1.5; c.stroke(); c.globalAlpha = 1; c.lineWidth = lw; c.stroke();
        }
    }
    /* Small, data-driven print details per style. They make each card feel designed rather than generated. */
    function details(c, pal, style, slide, rep, total) {
        if (slide.kind === 'intro' && style.id === 'contour') return;
        const fg = pal.fg, no = String(slide.index + 1).padStart(2, '0'), of = String(total).padStart(2, '0');
        const tiny = (str, x, y, o = {}) => text(c, str, x, y, { size: 22, weight: 600, color: fg, alpha: 0.6, ls: 3, family: MONO, ...o });
        if (style.id === 'contour') {
            c.save(); c.strokeStyle = rgba(fg, 0.26); c.lineWidth = 2;
            for (let y = 260; y < 1780; y += 28) { const major = ((y - 260) / 28) % 5 === 0; c.beginPath(); c.moveTo(0, y); c.lineTo(major ? 30 : 15, y); c.moveTo(W, y); c.lineTo(W - (major ? 30 : 15), y); c.stroke(); }
            c.restore();
            tiny(`${no} / ${of}`, W - PAD, 238, { align: 'right', max: 260 });
            if (!String(slide.kind).startsWith('share')) { tiny(coords(slide.seed), PAD, 1768, { max: 520 }); tiny(`ELEV. ${fmt(rep.minutes)} MIN`, W - PAD, 1768, { align: 'right', max: 420 }); }
        } else if (style.id === 'mixtape') {
            tiny(`SIDE A · TRACK ${no}`, PAD, 96, { alpha: 0.75 }); tiny('C-60 · TYPE II', W - PAD, 96, { align: 'right', alpha: 0.75, max: 360 });
            c.save(); c.fillStyle = rgba(fg, 0.4); for (let x = PAD; x < W - PAD; x += 28) { c.beginPath(); c.arc(x, 132, 3, 0, Math.PI * 2); c.fill(); } c.restore();
        } else if (style.id === 'volume') {
            c.save(); c.translate(W - PAD - 130, 250); c.rotate(0.12); c.fillStyle = pal.accent; roundRect(c, -130, -30, 260, 60, 30); c.fill(); text(c, `NO. ${no}`, 0, -17, { size: 30, weight: 900, color: pal.ink, align: 'center', max: 220, ls: 2 }); c.restore();
        } else {
            tiny(`No. ${no}`, W - PAD, 240, { align: 'right', alpha: 0.8, max: 260 });
        }
    }

    const PAINTERS = {
        contour(c, pal, t, audio, seed, slide) {
            /* 2026: a near-black field, the song's own artwork blurred underneath, glowing morphing elevation bands that
               blend from neon core to background, and fine contour lines. The intro is the glowing sound-wave arcs. */
            const bg = pal.bg[0]; c.fillStyle = bg; c.fillRect(0, 0, W, H);
            drawWall(c, pal, slide?.kind === 'intro' ? 0.4 : 0.55);
            const ramp = pal.ramp || FLUID_DEFAULT;
            if (slide?.kind === 'intro') { const g = c.createRadialGradient(W / 2, 700, 40, W / 2, 700, 900); g.addColorStop(0, rgba(ramp[1], 0.22)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); waveArcs(c, t, audio, pal.wall ? [ramp[0], ramp[1]] : ['#62ff7c', '#7b5cff']); return; }
            const r = rng(seed * 31 + 7), bins = audio.bins, lvl = audio.level, share = String(slide?.kind).startsWith('share');
            const sector = a => { if (!bins) return lvl * 0.7 + 0.12 * Math.sin(a * 3 + t * 1.6); const i = Math.floor(((a / (Math.PI * 2)) % 1 + 1) % 1 * 14); return bins[i] / 255; };
            const blobs = share ? [] : [
                { cx: W * (0.1 + r() * 0.8), cy: -150 + r() * 120, R: 430, ph: 0 },
                { cx: W * (0.15 + r() * 0.7), cy: H + 110 + r() * 80, R: 520, ph: 2.3 }
            ];
            const shape = (cx, cy, R, ph, k, n, f) => {
                c.beginPath();
                for (let i = 0; i <= 110; i++) {
                    const a = i / 110 * Math.PI * 2;
                    const rr = R * (1 + 0.11 * Math.sin(3 * a + f[0] + t * 0.22 + ph) + 0.065 * Math.sin(5 * a + f[1] - t * 0.17) + 0.035 * Math.sin(8 * a + f[2] + t * 0.3) + sector(a) * 0.1 * (k / n));
                    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.92; i ? c.lineTo(px, py) : c.moveTo(px, py);
                }
                c.closePath();
            };
            blobs.forEach(bl => {
                const f = [r() * 6, r() * 6, r() * 6], n = 12;
                for (let k = 0; k < n; k++) {
                    const u = k / (n - 1), R = bl.R * (1 - u * 0.86);
                    shape(bl.cx, bl.cy, R, bl.ph, k, n, f);
                    c.fillStyle = mix(bg, rampAt(ramp, 1 - u), 0.05 + Math.pow(u, 2.1) * 0.9); c.fill(); c.strokeStyle = rgba(bg, 0.55); c.lineWidth = 3; c.stroke();
                }
                for (let k = 1; k <= 8; k++) { shape(bl.cx, bl.cy, bl.R * (1 + k * 0.11), bl.ph, n, n, f); c.strokeStyle = rgba(ramp[1], Math.max(0.03, 0.3 - k * 0.03)); c.lineWidth = k % 3 === 0 ? 3 : 1.8; c.stroke(); }
            });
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
            drawWall(c, pal, 0.45);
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
        push('share1', { dur: 9000, alt: 'Your Wrapped card: top artists, songs and minutes' }); push('share2', { dur: 9000, alt: 'Your Wrapped card: top artist, song and album' }); push('share3', { dur: 12000, alt: 'Your Wrapped card: listening age, sound status and year as a book' });
        S.forEach((s, i) => { s.index = i; s.seed = 3 + i * 5; });
        return S;
    }

    /* ------------------------------------------------------------------ slide renderer (two layers: background + foreground) */
    const CARD = { x: PAD, y: 300, w: W - PAD * 2, h: 1400, r: 30, art: 640 };
    const CARD_ACCENT = ['#f98a6f', '#a3a3ff', '#d4f26b'];
    const isShare = slide => String(slide.kind).startsWith('share');
    function cardPanel(pal) { return pal.id === 'contour' ? '#181818' : isLight(pal) ? mix(pal.bg[0], '#ffffff', 0.6) : mix(pal.bg[0], '#000000', 0.55); }
    const setup = (c, ctx2) => { c.save(); c.setTransform(ctx2.scale, 0, 0, ctx2.scale, 0, 0); c.imageSmoothingQuality = 'high'; };

    function drawBackground(c, slide, rep, style, ctx2) {
        const { t, audio } = ctx2, total = ctx2.total || 19, pal = palFor(style, slide); pal.id = style.id;
        setup(c, ctx2);
        PAINTERS[style.id](c, pal, t, audio, slide.seed, slide);
        if (isShare(slide)) {
            const { x, y, w, h, r, art } = CARD; fakeShadow(c, x, y, w, h, r, 40, 0.4, 26);
            c.save(); roundRect(c, x, y, w, h, r); c.clip(); c.fillStyle = cardPanel(pal); c.fillRect(x, y, w, h);
            c.save(); c.beginPath(); c.rect(x, y, w, art); c.clip();
            const colors = pal.ramp || [pal.accent, pal.line, mix(pal.accent, '#ffffff', 0.45), mix(pal.line, '#000000', 0.35), pal.fg, pal.accent];
            fluid(c, x, y, w, art, t, slide.seed, colors, audio.level); c.restore(); c.restore();
        }
        details(c, pal, style, slide, rep, total);
        finish(c, pal, style, t, style.animated && !ctx2.still);
        c.restore();
    }

    function drawForeground(c, slide, rep, style, ctx2) {
        const { t, p, imgs } = ctx2, pal = palFor(style, slide); pal.id = style.id;
        const fg = pal.fg, sub = pal.sub, light = isLight(pal);
        const small = contrast(pal.accent, pal.bg[0]) >= 3 ? pal.accent : pal.fg; // accent for small text only when it stays readable
        const isC = style.id === 'contour', ramp = pal.ramp || [pal.accent, pal.line, pal.fg];
        const classic = style.id === 'classic', heavy = classic ? 900 : 800;
        const radius = style.id === 'mixtape' ? 14 : style.id === 'volume' ? 56 : classic ? 0 : isC ? 12 : 36;
        const head = (size, o = {}) => ({ size, weight: heavy, family: isC ? HEAD_FAMILY : FONT_STACK, ...o });
        setup(c, ctx2);
        const K = slide.kind;
        if (!(isC && K === 'intro')) drawBrand(c, pal, light);
        if (!(isC && K === 'intro')) text(c, `${rep.year}`, W - PAD, 176, { size: 44, weight: 800, color: fg, align: 'right', max: 300, alpha: 0.9 });
        const kicker = (str, y = 330) => reveal(c, p, 0, () => text(c, str, PAD, y, { size: 44, weight: 700, color: sub, max: W - PAD * 2, lines: 2, lh: 1.15 }));
        const art = key => imgs.get(key) || null;
        const rule = (y, a = 0.2) => { c.fillStyle = rgba(fg, a); c.fillRect(PAD, y, W - PAD * 2, 2); };
        const plate = (img, x, y, w, h, rd, seed) => {
            fakeShadow(c, x, y, w, h, rd, 36, 0.35, 24); drawArt(c, img, x, y, w, h, rd, seed, pal);
            if (isC) { c.save(); c.strokeStyle = rgba(fg, 0.5); c.lineWidth = 2; const g = 20, L = 34; [[x - g, y - g, 1, 1], [x + w + g, y - g, -1, 1], [x - g, y + h + g, 1, -1], [x + w + g, y + h + g, -1, -1]].forEach(([cx, cy, sx, sy]) => { c.beginPath(); c.moveTo(cx + sx * L, cy); c.lineTo(cx, cy); c.lineTo(cx, cy + sy * L); c.stroke(); }); c.restore(); }
        };
        const emblem = (cx, cy, R, seedStr) => {
            const r = rng(hash(seedStr)), f = [r() * 6, r() * 6, r() * 6], n = 9;
            for (let k = 0; k < n; k++) {
                const u = k / (n - 1), RR = R * (1 - u * 0.82); c.beginPath();
                for (let i = 0; i <= 80; i++) { const a = i / 80 * Math.PI * 2, rr = RR * (1 + 0.1 * Math.sin(3 * a + f[0] + 1) + 0.06 * Math.sin(5 * a + f[1]) + 0.03 * Math.sin(8 * a + f[2])); const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; i ? c.lineTo(px, py) : c.moveTo(px, py); }
                c.closePath(); c.fillStyle = rampAt(ramp, 1 - u); c.fill(); c.strokeStyle = rgba(pal.bg[0], 0.5); c.lineWidth = 3; c.stroke();
            }
        };
        const logoDot = (x, y, d, col) => { drawSpotifyMark(c, x, y, d, col, cardPanel(pal)); };

        if (K === 'intro') {
            if (isC) {
                reveal(c, p, 0, () => { fakeShadowCircle(c, W / 2, 760, 88, 30, 0.35, 10); drawSpotifyMark(c, W / 2 - 88, 672, 176, '#1ed760', '#0b0b0b'); }, 20);
                reveal(c, p, 1, () => text(c, String(rep.year), W / 2, 900, { ...head(190), color: '#fff', align: 'center', max: W - PAD * 2, ls: -4 }));
                reveal(c, p, 2, () => text(c, 'Wrapped', W / 2, 1100, { ...head(190), color: '#fff', align: 'center', max: W - PAD * 2, ls: -4 }));
                reveal(c, p, 3, () => { text(c, rep.sample ? 'Sample preview' : 'Wrapped is ready', W / 2, 1380, { size: 44, weight: 800, color: '#fff', align: 'center' }); text(c, 'Your year in audio is waiting.', W / 2, 1450, { size: 34, weight: 500, color: 'rgba(255,255,255,.62)', align: 'center' }); });
                reveal(c, p, 4, () => { c.fillStyle = '#cdb8ff'; roundRect(c, W / 2 - 250, 1560, 500, 118, 59); c.fill(); text(c, 'Let’s go  →', W / 2, 1596, { size: 42, weight: 800, color: '#1b1230', align: 'center', max: 440 }); });
            } else {
                reveal(c, p, 0, () => text(c, 'Your', PAD, 560, { size: 120, weight: heavy, color: fg }));
                reveal(c, p, 1, () => text(c, String(rep.year), PAD - 8, 650, { size: 430, weight: 900, color: pal.accent, max: W - PAD * 2 + 8, ls: -14 }));
                reveal(c, p, 2, () => text(c, 'Wrapped', PAD, 1080, { size: 220, weight: 900, color: fg, max: W - PAD * 2, ls: -6 }));
                reveal(c, p, 3, () => text(c, rep.sample ? 'A sample of what your year could look like.' : 'Your year in music, in one story.', PAD, 1380, { size: 52, weight: 600, color: sub, lines: 2, max: 800 }));
            }
        } else if (K === 'first') {
            kicker('Let’s start at the very beginning');
            reveal(c, p, 1, () => plate(art('first'), (W - 700) / 2, 560, 700, 700, radius, rep.first.t));
            reveal(c, p, 2, () => { const y2 = text(c, rep.first.t, PAD, 1330, { ...head(76), color: fg, lines: 2 }); text(c, rep.first.a, PAD, y2 + 8, { size: 50, weight: 600, color: sub, lines: 1 }); });
            reveal(c, p, 3, () => text(c, `Your first play of ${rep.year}${rep.first.ts ? ' · ' + new Date(rep.first.ts).toLocaleString(undefined, { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}`, PAD, 1630, { size: 36, weight: 600, color: sub, lines: 1 }));
        } else if (K === 'minutes') {
            kicker('You spent');
            reveal(c, p, 1, () => { const n = Math.round(rep.minutes * ease(p * 1.1)); text(c, fmt(n), PAD, 560, { ...head(310), color: pal.accent, max: W - PAD * 2, ls: -10 }); });
            reveal(c, p, 2, () => text(c, `minutes listening in ${rep.year}.`, PAD, 1010, { ...head(84), color: fg, lines: 2 }));
            reveal(c, p, 3, () => {
                const days = rep.minutes / 1440, albumsN = Math.round(rep.minutes / 45);
                const line = days >= 1 ? `That’s ${days.toFixed(days >= 10 ? 0 : 1)} full days of music.` : `That’s about ${fmt(albumsN)} albums back to back.`;
                const y2 = text(c, line, PAD, 1280, { size: 54, weight: 700, color: fg, lines: 2 });
                text(c, `${fmt(rep.plays)} plays · ${fmt(rep.artists.length)} artists · ${fmt(rep.songs.length)} songs${rep.approx ? ' · includes earlier streaming history' : ''}`, PAD, y2 + 24, { size: 36, weight: 600, color: sub, lines: 2 });
            });
        } else if (K === 'song1') {
            const s = rep.songs[0]; kicker('Your top song');
            reveal(c, p, 1, () => plate(art('song:0'), (W - 720) / 2, 520, 720, 720, radius, s.t));
            reveal(c, p, 2, () => { const y2 = text(c, s.t, PAD, 1310, { ...head(88), color: fg, lines: 2 }); text(c, s.a, PAD, y2 + 6, { size: 52, weight: 600, color: sub }); });
            reveal(c, p, 3, () => text(c, `${fmt(s.n)} plays · ${fmt(Math.round(s.s / 60))} minutes`, PAD, 1640, { size: 46, weight: 800, color: small, lines: 1 }));
        } else if (K === 'songs' || K === 'artists' || K === 'albums') {
            const rows = K === 'songs' ? rep.songs : K === 'artists' ? rep.artists : rep.albums;
            kicker(K === 'songs' ? 'Your top songs' : K === 'artists' ? 'Your top artists' : 'Your top albums');
            rows.slice(0, 5).forEach((row, i) => reveal(c, p, i + 1, () => {
                const y0 = 470 + i * 236, title = K === 'artists' ? row.name : K === 'songs' ? row.t : row.name, subtitle = K === 'songs' ? row.a : K === 'albums' ? row.artist : `${fmt(row.n)} plays`;
                if (isC && i) rule(y0 - 28, 0.14);
                text(c, String(i + 1), PAD, y0 + 30, { ...head(90), color: i === 0 ? small : sub, max: 130 });
                const key = `${K === 'songs' ? 'song' : K === 'artists' ? 'artist' : 'album'}:${i}`;
                drawArt(c, art(key), PAD + 130, y0, 180, 180, K === 'artists' ? 90 : Math.min(radius, 30), title, pal);
                text(c, title, PAD + 350, y0 + 22, { ...head(50), color: fg, max: W - PAD * 2 - 350, lines: 2, lh: 1.05 });
                text(c, subtitle, PAD + 350, y0 + 124, { size: 34, weight: 600, color: sub, max: W - PAD * 2 - 350 - (K !== 'artists' ? 150 : 0) });
                if (K !== 'artists') text(c, `${fmt(row.n)} plays`, W - PAD, y0 + 140, { size: 28, weight: 700, color: small, align: 'right', max: 240 });
            }, 30));
        } else if (K === 'artist1') {
            const a = rep.artists[0]; kicker('Your top artist');
            reveal(c, p, 1, () => {
                fakeShadowCircle(c, W / 2, 860, 360, 36, 0.35, 24);
                c.save(); c.beginPath(); c.arc(W / 2, 860, 360, 0, Math.PI * 2); c.clip(); drawArt(c, art('artist:0'), W / 2 - 360, 500, 720, 720, 0, a.name, pal); c.restore();
                c.strokeStyle = pal.accent; c.lineWidth = 10; c.beginPath(); c.arc(W / 2, 860, 372, 0, Math.PI * 2); c.stroke();
                if (isC) { c.strokeStyle = rgba(fg, 0.3); c.lineWidth = 2; [420, 470].forEach((rr, i) => { c.beginPath(); c.ellipse(W / 2, 860, rr, rr * (i ? 0.3 : 0.18), -0.25, 0, Math.PI * 2); c.stroke(); }); }
            });
            reveal(c, p, 2, () => text(c, a.name, W / 2, 1290, { ...head(120), color: fg, align: 'center', lines: 2, ls: -3 }));
            reveal(c, p, 3, () => text(c, `${fmt(a.n)} plays${a.minutes ? ' · ' + fmt(a.minutes) + ' minutes' : ''}`, W / 2, 1620, { size: 48, weight: 700, color: small, align: 'center' }));
        } else if (K === 'genres') {
            kicker('Your top genres');
            const top = rep.genres.slice(0, 5), max = top[0].n, sum = rep.genres.reduce((tt, g) => tt + g.n, 0);
            top.forEach((g, i) => reveal(c, p, i + 1, () => {
                const y0 = 500 + i * 230, w = (W - PAD * 2) * Math.max(0.18, g.n / max) * ease(p * 1.2);
                c.fillStyle = i === 0 ? pal.accent : isC ? mix(pal.bg[0], ramp[i % ramp.length], 0.7) : rgba(pal.accent, 0.55 - i * 0.07); roundRect(c, PAD, y0, w, 150, classic ? 0 : isC ? 16 : 28); c.fill();
                text(c, g.name, PAD + 36, y0 + 36, { ...head(56), color: i === 0 || isC ? pal.ink : fg, max: w - 60, lines: 1 });
                text(c, `${Math.round(g.n / sum * 100)}%`, W - PAD, y0 + 168, { size: 30, weight: 700, color: sub, align: 'right', max: 200 });
            }, 30));
        } else if (K === 'age') {
            kicker('Your listening age');
            reveal(c, p, 1, () => text(c, String(Math.round(rep.listeningAge * ease(p * 1.1))), PAD, 500, { ...head(520), color: pal.accent, ls: -18, max: W - PAD * 2 }));
            reveal(c, p, 2, () => text(c, `Much of your music comes from around ${rep.era}.`, PAD, 1240, { size: 66, weight: 800, color: fg, lines: 3 }));
        } else if (K === 'clock') {
            kicker('When you listen');
            reveal(c, p, 1, () => text(c, hourLabel(rep.peakHour), PAD, 450, { ...head(230), color: pal.accent, ls: -8, max: W - PAD * 2 }));
            reveal(c, p, 2, () => text(c, 'is your peak hour.', PAD, 790, { ...head(66), color: fg }));
            reveal(c, p, 3, () => {
                const max = Math.max(...rep.hours, 1), bw = (W - PAD * 2) / 24, base = 1330;
                rep.hours.forEach((v, h) => { const bh = Math.max(10, (v / max) * 360 * ease(p * 1.2)); c.fillStyle = h === rep.peakHour ? pal.accent : rgba(fg, 0.28); roundRect(c, PAD + h * bw + 3, base - bh, bw - 6, bh, classic ? 2 : 8); c.fill(); });
                const px = PAD + rep.peakHour * bw + bw / 2; c.fillStyle = pal.accent; c.beginPath(); c.moveTo(px, base + 14); c.lineTo(px - 10, base + 32); c.lineTo(px + 10, base + 32); c.closePath(); c.fill();
                [0, 6, 12, 18].forEach(h => text(c, hourLabel(h), PAD + h * bw, base + 50, { size: 26, weight: 600, color: sub, max: 140 }));
            });
            reveal(c, p, 4, () => text(c, `${fmt(rep.activeDays)} active days · longest streak ${fmt(rep.streak)} day${rep.streak === 1 ? '' : 's'}`, PAD, 1540, { size: 42, weight: 700, color: fg, lines: 2 }));
        } else if (K === 'status') {
            kicker('Your Sound Status');
            reveal(c, p, 1, () => text(c, rep.status.name, PAD, 420, { ...head(165), color: pal.accent, lines: 2, lh: 0.98, ls: -4 }));
            reveal(c, p, 2, () => emblem(W / 2 + 120, 1130, 250, rep.status.name));
            reveal(c, p, 3, () => text(c, rep.status.line, PAD, 1450, { size: 56, weight: 700, color: fg, lines: 3, lh: 1.14 }));
        } else if (K === 'book') {
            kicker('Your year as a book');
            reveal(c, p, 1, () => {
                const bx = (W - 640) / 2, by = 450, bwid = 640, bh = 980, rd = classic ? 6 : isC ? 10 : 26;
                fakeShadow(c, bx, by, bwid, bh, rd, 40, 0.4, 28); c.fillStyle = isC ? mix(pal.bg[0], ramp[1], 0.2) : pal.accent; roundRect(c, bx, by, bwid, bh, rd); c.fill();
                if (isC) { c.save(); roundRect(c, bx, by, bwid, bh, rd); c.clip(); emblem(bx + bwid * 0.62, by + bh * 0.8, 330, rep.book); c.restore(); }
                c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(bx, by, 44, bh); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(bx + 44, by, 3, bh);
                c.strokeStyle = rgba(isC ? fg : pal.ink, 0.55); c.lineWidth = 4; roundRect(c, bx + 84, by + 50, bwid - 130, bh - 100, 8); c.stroke();
                text(c, rep.book, bx + bwid / 2 + 22, by + 130, { ...head(78), color: isC ? fg : pal.ink, align: 'center', max: bwid - 210, lines: 6, lh: 1.04 });
                text(c, `A ${rep.year} Mujic Original`, bx + bwid / 2 + 22, by + bh - 150, { size: 26, weight: 600, color: isC ? fg : rgba(pal.ink, 0.85), align: 'center', max: bwid - 200, ls: 2 });
                const bar = rng(hash(rep.book)); c.fillStyle = isC ? fg : pal.ink; for (let i = 0, x = bx + bwid / 2 - 70; i < 34; i++) { const w = 2 + Math.floor(bar() * 4); c.fillRect(x, by + bh - 110, w, 38); x += w + 2; }
            });
        } else if (K === 'card') {
            const a = rep.artists[slide.rank]; kicker(`Top artist trading card · #${slide.rank + 1}`);
            reveal(c, p, 1, () => {
                const cw = 760, ch = 1130, cx = (W - cw) / 2, cy = 440;
                const body = pal.bg[1] === pal.bg[0] ? pal.ink : pal.bg[1], bodyLight = isLight({ bg: [body] }), bodyFg = bodyLight ? '#111' : '#fff', bodySub = bodyLight ? 'rgba(0,0,0,.62)' : 'rgba(255,255,255,.7)';
                c.save(); c.translate(W / 2, cy + ch / 2); c.rotate(-0.025); c.translate(-W / 2, -(cy + ch / 2));
                fakeShadow(c, cx, cy, cw, ch, classic ? 14 : 48, 44, 0.45, 30);
                const foil = c.createLinearGradient(cx, cy, cx + cw, cy + ch); [0, 0.25, 0.5, 0.75, 1].forEach((st, i) => foil.addColorStop(st, [ramp[0], ramp[2] || ramp[1], ramp[1], ramp[2] || ramp[0], ramp[0]][i]));
                c.fillStyle = foil; roundRect(c, cx, cy, cw, ch, classic ? 14 : 48); c.fill();
                c.fillStyle = body; roundRect(c, cx + 22, cy + 22, cw - 44, ch - 44, classic ? 8 : 32); c.fill();
                drawArt(c, art(`artist:${slide.rank}`), cx + 52, cy + 52, cw - 104, 540, classic ? 4 : 22, a.name, pal);
                c.fillStyle = 'rgba(0,0,0,.55)'; roundRect(c, cx + 72, cy + 72, 170, 46, 23); c.fill();
                text(c, `No. ${String(slide.rank + 1).padStart(2, '0')} / 05`, cx + 157, cy + 83, { size: 22, weight: 700, color: '#fff', align: 'center', max: 150, family: MONO, ls: 1 });
                text(c, a.name, cx + 56, cy + 630, { ...head(72), color: bodyFg, max: cw - 112, lines: 2, lh: 1.04 });
                c.fillStyle = bodyLight ? 'rgba(0,0,0,.15)' : 'rgba(255,255,255,.18)'; c.fillRect(cx + 56, cy + 790, cw - 112, 2);
                [['PLAYS', fmt(a.n)], ['MINUTES', a.minutes ? fmt(a.minutes) : '—'], ['SONGS', fmt(a.songCount || 0)]].forEach(([k, v], i) => { const x = cx + 56 + i * 220; text(c, v, x, cy + 810, { ...head(52), color: ramp[0] === body ? ramp[1] : ramp[0], max: 200 }); text(c, k, x, cy + 880, { size: 20, weight: 600, color: bodySub, max: 200, family: MONO, ls: 3 }); });
                if (a.topSong) text(c, `TOP SONG · ${a.topSong}`, cx + 56, cy + 950, { size: 24, weight: 600, color: bodyFg, alpha: 0.85, max: cw - 112, lines: 2, family: MONO, ls: 1 });
                const bar = rng(hash(a.name)); c.fillStyle = bodyFg; c.globalAlpha = 0.7; for (let i = 0, x = cx + 56; i < 46; i++) { const w = 2 + Math.floor(bar() * 4); c.fillRect(x, cy + ch - 118, w, 34); x += w + 3; } c.globalAlpha = 1;
                c.save(); roundRect(c, cx, cy, cw, ch, classic ? 14 : 48); c.clip(); c.fillStyle = 'rgba(255,255,255,.07)'; c.translate(cx + 220, cy); c.rotate(0.35); c.fillRect(0, -200, 120, ch + 400); c.restore();
                c.restore();
            }, 80);
        } else if (isShare(slide)) {
            /* The three shareable summary cards — dark panel, liquid-contour art on top, coloured labels below. */
            const { x, y, w, h, art: ah } = CARD, v = Number(K.slice(5)) - 1, accent = isC ? CARD_ACCENT[v] : (contrast(pal.accent, cardPanel(pal)) >= 3 ? pal.accent : pal.fg);
            const labelC = 'rgba(255,255,255,.55)', lab = (str, X, Y, o = {}) => text(c, str, X, Y, { size: 25, weight: 500, color: isLight({ bg: [cardPanel(pal)] }) ? 'rgba(0,0,0,.55)' : labelC, max: 400, ...o });
            const val = (str, X, Y, o = {}) => text(c, str, X, Y, { size: 32, weight: 700, color: accent, max: 400, ...o });
            const px = x + 60, py = y + ah;
            reveal(c, p, 0, () => {
                if (v === 0) plate(art('artist:0'), x + (w - 380) / 2, y + 130, 380, 380, 6, rep.artists[0]?.name || 'A');
                else if (v === 1) { const arr = [[art('artist:0'), x + 70, y + 80, 330, rep.artists[0]?.name], [art('song:0'), x + w - 350, y + 150, 280, rep.songs[0]?.t], [art('album:0') || art('artist:1'), x + 190, y + 340, 250, rep.albums[0]?.name || rep.artists[1]?.name]]; arr.forEach(([im, ax, ay, as, nm]) => { fakeShadow(c, ax, ay, as, as, 6, 20, 0.3, 12); drawArt(c, im, ax, ay, as, as, 6, nm || 'M', pal); }); }
                else { fakeShadowCircle(c, x + w / 2, y + ah / 2, 200, 24, 0.3, 14); c.save(); c.beginPath(); c.arc(x + w / 2, y + ah / 2, 200, 0, Math.PI * 2); c.clip(); drawArt(c, art('artist:0') || art('song:0'), x + w / 2 - 200, y + ah / 2 - 200, 400, 400, 0, rep.artists[0]?.name || 'A', pal); c.restore(); }
            }, 30);
            reveal(c, p, 1, () => {
                if (v === 0) {
                    lab('Top Artists', px, py + 40); lab('Top Songs', px + 430, py + 40);
                    for (let i = 0; i < 5; i++) { const yy = py + 90 + i * 46; if (rep.artists[i]) val(`${i + 1} ${rep.artists[i].name}`, px, yy, { size: 30, weight: 600, max: 390 }); if (rep.songs[i]) val(`${i + 1} ${rep.songs[i].t}`, px + 430, yy, { size: 30, weight: 600, max: 330 }); }
                    lab('Minutes Listened', px, py + 360); val(fmt(rep.minutes), px, py + 400, { size: 72, weight: 800, max: 400 });
                    const g = rep.genres[0] ? ['Top Genre', rep.genres[0].name] : rep.albums[0] ? ['Top Album', rep.albums[0].name] : ['Peak Hour', hourLabel(rep.peakHour)];
                    lab(g[0], px + 430, py + 360); val(g[1], px + 430, py + 400, { size: 44, weight: 800, max: 330, lines: 2, lh: 1.05 });
                } else if (v === 1) {
                    const cells = [['Top Artist', rep.artists[0]?.name || '—', rep.artists[0] ? `${fmt(rep.artists[0].n)} plays` : ''], ['Top Song', rep.songs[0]?.t || '—', rep.songs[0] ? `${fmt(rep.songs[0].n)} plays` : ''],
                        rep.albums[0] ? ['Top Album', rep.albums[0].name, `${fmt(rep.albums[0].n)} plays`] : ['Top Artist #2', rep.artists[1]?.name || '—', rep.artists[1] ? `${fmt(rep.artists[1].n)} plays` : ''],
                        rep.genres[0] ? ['Top Genre', rep.genres[0].name, `${Math.round(rep.genres[0].n / (rep.genres.reduce((s, g) => s + g.n, 0) || 1) * 100)}% of plays`] : ['Peak Hour', hourLabel(rep.peakHour), `${fmt(rep.activeDays)} active days`]];
                    cells.forEach(([l, vv, sb], i) => { const cx2 = px + (i % 2) * 430, cy2 = py + 40 + Math.floor(i / 2) * 250; lab(l, cx2, cy2); val(vv, cx2, cy2 + 44, { size: 42, weight: 800, max: 390, lines: 2, lh: 1.05 }); lab(sb, cx2, cy2 + 140, { size: 26 }); });
                } else {
                    lab('Listening Age', px, py + 40); val(rep.listeningAge ? String(rep.listeningAge) : '—', px, py + 84, { size: 72, weight: 800 });
                    lab('Sound Status', px + 430, py + 40); val(rep.status.name, px + 430, py + 84, { size: 46, weight: 800, max: 340, lines: 2, lh: 1.05 });
                    lab('Your Year as a Book', px, py + 250); val(rep.book, px, py + 296, { size: 56, weight: 800, max: w - 120, lines: 3, lh: 1.08 });
                }
            }, 24);
            logoDot(px, y + h - 100, 56, accent);
            text(c, SITE.toUpperCase(), x + w - 60, y + h - 88, { size: 24, weight: 700, color: accent, align: 'right', max: 600, ls: 2 });
        }

        text(c, rep.sample ? 'SAMPLE DATA · MADE WITH MUJIC' : `MADE WITH MUJIC · ${SITE.toUpperCase()}`, W / 2, 1824, { size: 22, weight: 600, color: sub, align: 'center', max: W - PAD * 2, family: MONO, ls: 3, alpha: 0.85 });
        c.restore();
    }
    /* One-shot render of both layers (share/save export and style thumbnails). */
    function drawSlide(c, slide, rep, style, ctx2) { drawBackground(c, slide, rep, style, ctx2); drawForeground(c, slide, rep, style, ctx2); }

    /* ------------------------------------------------------------------ images */
    const imgCache = new Map();
    function loadImage(src, timeout = 2500) {
        return new Promise(resolve => {
            const img = new Image(); let done = false; const finish = v => { if (done) return; done = true; clearTimeout(timer); resolve(v); };
            const timer = setTimeout(() => finish(null), timeout); img.decoding = 'async';
            try { if (new URL(src, location.href).origin !== location.origin && !/^(?:blob:|data:)/i.test(src)) img.crossOrigin = 'anonymous'; } catch (_) {}
            img.onload = () => finish(img.naturalWidth > 1 ? img : null); img.onerror = () => finish(null); img.src = src;
        });
    }
    /* Streaming covers live on CDNs without CORS headers; they must go through the app's media proxy (as the lyric share
       card does) or the canvas could not read them. Without this the artist/song images never appeared. */
    function proxiedUrl(url) {
        try {
            if (/^(?:blob:|data:)/i.test(url) || /__mujic_media__|\/media\?/.test(url)) return url;
            const u = new URL(url, location.href); if (u.origin === location.origin) return u.href;
            const px = window.OnlineMusic?.getImage?.({ image: u.href }); return px ? String(px) : '';
        } catch (_) { return ''; }
    }
    async function resolveArt(item, title) {
        try {
            if (item.aid) { const u = await ArtworkCache.getUrl(item.aid, title); if (u && !/^data:image\/svg/.test(u)) { const i = await loadImage(u); if (i) return i; } }
            if (item.img) {
                const tried = new Set();
                for (const src of [proxiedUrl(item.img), item.img]) { if (!src || tried.has(src)) continue; tried.add(src); const i = await loadImage(src, 7000); if (i) return i; } // 7s: the proxy may be waking up
            }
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
        imgCache.clear(); artState.clear(); const queue = artTargets(rep);
        if (!window.OnlineMusic && queue.some(q => q[1].img && !/^(?:blob:|data:)/i.test(q[1].img)) && window.MujicModules?.ensureOnline) {
            try { await Promise.race([window.MujicModules.ensureOnline(), new Promise(r => setTimeout(r, 4000))]); } catch (_) {}
        }
        // Most important first so the top song/artist (used for the backgrounds) appear as soon as possible.
        queue.sort((a, b) => (a[0] === 'song:0' || a[0] === 'artist:0' ? -1 : 0) - (b[0] === 'song:0' || b[0] === 'artist:0' ? -1 : 0));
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
    const V = { open: false, rep: null, slides: [], idx: 0, style: 'contour', year: 0, raf: 0, t0: 0, slideStart: 0, elapsed: 0, paused: false, holdPause: false, canvas: null, c: null, bgC: null, bgX: null, fgC: null, fgX: null, bgDirty: true, fgDirty: true, lastBg: 0, lastFg: 0, lastP: 0, bgInterval: 80, fgInterval: 33, bgCost: 0, returnFocus: null, pickerOpen: false, keyHandler: null, fontsReady: null, scale: 0.5 };

    function ensureFonts() {
        if (V.fontsReady) return V.fontsReady;
        if (!document.querySelector('link[data-wrapped-font]')) {
            const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.wrappedFont = '1';
            l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800;900&family=Figtree:wght@500;700;800;900&display=swap'; document.head.appendChild(l);
        }
        V.fontsReady = Promise.race([Promise.all([...['500', '600', '700', '800', '900'].map(w => document.fonts?.load(`${w} 40px Inter`).catch(() => null)), document.fonts?.load('800 40px Figtree').catch(() => null)]), new Promise(r => setTimeout(r, 2200))]);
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
        V.bgC = document.createElement('canvas'); V.bgX = V.bgC.getContext('2d'); V.fgC = document.createElement('canvas'); V.fgX = V.fgC.getContext('2d');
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
        const coarse = !!window.matchMedia?.('(pointer: coarse)').matches || document.body.classList.contains('low-end-mode');
        const dpr = Math.min(window.devicePixelRatio || 1, 2); const w = Math.min(coarse ? 720 : W, Math.round(r.width * dpr)), h = Math.round(w * H / W);
        if (V.canvas.width !== w) { [V.canvas, V.bgC, V.fgC].forEach(cv => { cv.width = w; cv.height = h; }); }
        V.scale = w / W; draw(true);
    }

    /* ------------------------------------------------------------------ rendering loop
       Two cached layers keep phones smooth: the background (artwork wash, contour bands, grain) re-renders at an adaptive
       ~3–14 fps; the foreground (text, covers) re-renders only while a card animates in. The visible canvas just composites. */
    function currentStyle() { return STYLES[V.style] || STYLES.contour; }
    function draw(force) { if (force) { V.bgDirty = true; V.fgDirty = true; } paint(performance.now()); }
    function paint(now) {
        if (!V.open || !V.c || !V.slides.length) return; const slide = V.slides[V.idx]; if (!slide) return;
        const style = currentStyle(), motion = !reduceMotion(), t = (now - V.t0) / 1000, p = motion ? clamp((now - V.slideStart) / 900) : 1; let changed = false;
        const shared = { imgs: imgCache, scale: V.scale, total: V.slides.length };
        if (V.bgDirty || (motion && style.animated && now - V.lastBg >= V.bgInterval)) {
            const s0 = performance.now(); drawBackground(V.bgX, slide, V.rep, style, { ...shared, t: motion ? t : 2.4, audio: motion ? audioNow(t) : { level: 0.1, bins: null } });
            V.bgCost = V.bgCost * 0.8 + (performance.now() - s0) * 0.2; V.bgInterval = clamp(Math.round(V.bgCost * 2.5), 70, 350); V.lastBg = now; V.bgDirty = false; changed = true;
        }
        if (V.fgDirty || (p < 1 && now - V.lastFg >= V.fgInterval) || (V.lastP < 1 && p >= 1)) {
            const s0 = performance.now(); V.fgX.clearRect(0, 0, V.fgC.width, V.fgC.height); drawForeground(V.fgX, slide, V.rep, style, { ...shared, t: 2.4, p });
            V.fgInterval = clamp(Math.round((performance.now() - s0) * 1.5), 33, 120); V.lastFg = now; V.fgDirty = false; V.lastP = p; changed = true;
        }
        if (changed) { V.c.clearRect(0, 0, V.canvas.width, V.canvas.height); V.c.drawImage(V.bgC, 0, 0); V.c.drawImage(V.fgC, 0, 0); }
    }
    function frame(now) {
        if (!V.open) return; V.raf = requestAnimationFrame(frame);
        const slide = V.slides[V.idx]; if (!slide) return;
        if (!V.paused && !V.holdPause && !V.pickerOpen && !V.empty) { V.elapsed += now - (V.lastTick || now); }
        V.lastTick = now; paint(now);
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
            const cc = cv.getContext('2d'); drawSlide(cc, slide, V.rep, STYLES[cv.dataset.thumb], { t: 2.4, p: 1, audio: { level: 0.1, bins: null }, imgs: imgCache, scale: cv.width / W, total: V.slides.length, still: true });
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
        drawSlide(cv.getContext('2d'), slide, V.rep, currentStyle(), { t: 2.4 + slide.index * 0.7, p: 1, audio: { level: 0.14, bins: null }, imgs: imgCache, scale: 1, total: V.slides.length, still: true });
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

    window.Wrapped = { open, close, goTo, setStyle, buildReport, STYLES, _drawSlide: drawSlide, _imgs: imgCache, _stats: () => ({ bgCost: +V.bgCost.toFixed(1), bgInterval: V.bgInterval, fgInterval: V.fgInterval, canvas: V.canvas?.width }), _buildSlides: buildSlides, _sampleYear: sampleYear, _preload: preloadArt, _logos: logos, _loadLogo: loadLogo };
})();
