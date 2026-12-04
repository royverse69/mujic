/* Copyright mujic@royverse69 */
        const AudioAdapter = {
            audio: new Audio(), ctx: null, source: null, analyser:null, eqFilters:[], compressor:null, masterGain:null, mediaMetadataRequestId:0,
            currentObjectUrl:null, visualizerRAF:0, visualizerLastFrameAt:0, visualizerFreqData:null, silenceStart:0, lastSilenceCheck:0, wakeLock:null, wakeLockRequest:null, wakeLockToastAt:0, lastMediaSeekAt:0, progressiveSeekCount:0,
            remoteAttemptInProgress:false, remoteAttemptToken:0, lastRemoteError:null, remoteRecoveryTrackId:null, remoteRecoveryAttempted:false,
            init: () => {
                AudioAdapter.audio.addEventListener('timeupdate', () => {
                    State.currentTime = AudioAdapter.audio.currentTime;
                    State.resumePosition = State.currentTime;
                    Stats.consumeAudioDelta(State.currentTime);
                    UI.updateProgress();
                    AudioAdapter.updateMediaSessionPosition();
                    window.MujicPiP?.sync?.();
                    if (State.currentTrackId && Date.now() - State.lastPositionSave > 5000) {
                        State.lastPositionSave = Date.now();
                        if(State.resumePlayback)StorageAdapter.saveSettings();
                        if(window.OnlineWorkspace)OnlineWorkspace.saveQueueSnapshot(State.playbackSourceMode==='online'?'online':'offline');
                    }
                    AudioAdapter.maybeSkipSilence();
                    if (State.isLyricsMode && State.currentLyrics && State.currentLyrics.isSynced) {
                        UI.syncLyrics(State.currentTime);
                    }
                });
                AudioAdapter.audio.addEventListener('waiting', () => { UI.setMiniPlayerBuffering?.(State.playbackSourceMode === 'online', Player.getCurrentTrack()); AudioAdapter.armStallWatchdog(); });
                AudioAdapter.audio.addEventListener('stalled', () => { UI.setMiniPlayerBuffering?.(State.playbackSourceMode === 'online', Player.getCurrentTrack()); AudioAdapter.armStallWatchdog(); });
                AudioAdapter.audio.addEventListener('playing', () => { UI.setMiniPlayerBuffering?.(false); AudioAdapter.clearStallWatchdog(); AudioAdapter.endTransition(); });
                AudioAdapter.audio.addEventListener('canplay', () => AudioAdapter.clearStallWatchdog());
                AudioAdapter.audio.addEventListener('error', () => { UI.setMiniPlayerBuffering?.(false); AudioAdapter.clearStallWatchdog(); });
                AudioAdapter.audio.addEventListener('loadedmetadata', () => {
                    State.duration = AudioAdapter.audio.duration;
                    const t = Player.getCurrentTrack();
                    const switchingResume = Boolean(t && State.modeResumePendingTrackId && String(State.modeResumePendingTrackId) === String(t.id));
                    if (State.resumePosition > 0 && t && (State.resumePlayback || switchingResume) && State.currentTrackId === t.id) {
                        const resume = Math.max(0, Math.min(State.resumePosition, Math.max(0, State.duration - 0.25)));
                        try { AudioAdapter.audio.currentTime = resume; } catch (e) { Utils.warn(e); }
                        State.currentTime = resume;
                        if (switchingResume) State.modeResumePendingTrackId = null;
                    }
                    UI.updateDuration(); UI.updateProgress(); AudioAdapter.updateMediaSessionPosition(true); window.MujicPiP?.sync?.();
                    if(t && (!t.duration || Math.abs(t.duration - State.duration) > 2)) {
                        t.duration = State.duration;
                        if (t.source !== 'machhar-online') StorageAdapter.saveTrackMeta(t);
                    }
                });
                AudioAdapter.audio.addEventListener('ended', () => {
                    if (State.sleepTimer.active && State.sleepTimer.endOfSong) {
                        Player.pause(); AudioAdapter.settlePaused(); Player.setSleepTimer('off'); UI.showToast("Sleep timer ended playback", "bedtime"); return;
                    }
                    Player.handleTrackEnded();
                });
                AudioAdapter.audio.addEventListener('play', () => { 
                    State.isPlaying = true; State.statsLastAudioTime = Number(AudioAdapter.audio.currentTime) || 0; UI.updatePlayPause(); AudioAdapter.startVisualizerLoop(); 
                    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
                    Player.syncNowPlaying?.(); window.MujicPiP?.sync?.();
                });
                AudioAdapter.audio.addEventListener('pause', () => {
                    // Pauses that are only part of a track change, or the natural end of a song that has a successor,
                    // must not flip the UI / OS media session to "paused".
                    if (AudioAdapter.transitioning) return;
                    if (AudioAdapter.audio.ended && (State.repeat > 0 || State.queueIndex < State.playbackOrder.length - 1 || State.playbackSourceMode === 'online')) return;
                    AudioAdapter.settlePaused();
                });
                AudioAdapter.audio.addEventListener('error', (e) => {
                    const track = Player.getCurrentTrack();
                    if (track?.source === 'machhar-online') {
                        // Per-URL failures are handled by playRemote's readiness promise while it
                        // tries the proxy routes. Only handle errors after a track had started.
                        if (AudioAdapter.remoteAttemptInProgress) return;
                        const trackId = String(track.id || '');
                        OnlineMusic.invalidateStream(track.id);
                        State.isPlaying = false;
                        const failedTime = Number(AudioAdapter.audio.currentTime);
                        if (Number.isFinite(failedTime) && failedTime > 0) State.currentTime = failedTime;
                        State.resumePosition = State.currentTime;
                        AudioAdapter.stopVisualizerLoop();
                        UI.updatePlayPause(); UI.updateProgress();
                        try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'; } catch (_) {}
                        console.error('Online stream error', {event:e, code:AudioAdapter.audio.error?.code, message:AudioAdapter.audio.error?.message});
                        if (AudioAdapter.remoteRecoveryTrackId !== trackId) {
                            AudioAdapter.remoteRecoveryTrackId = trackId;
                            AudioAdapter.remoteRecoveryAttempted = false;
                        }
                        if (!AudioAdapter.remoteRecoveryAttempted) {
                            AudioAdapter.remoteRecoveryAttempted = true;
                            const failedRequest = State.playbackRequestId;
                            UI.showToast('Stream interrupted. Trying a backup source…', 'info');
                            setTimeout(() => {
                                if (State.playbackRequestId === failedRequest && String(Player.getCurrentTrack()?.id || '') === trackId) {
                                    Player.startCurrentTrack({recovery:true, refreshStream:true, preserveTime:true});
                                }
                            }, 180);
                        } else {
                            UI.showToast('Streaming audio could not load. Check your connection or choose another track.', 'error');
                        }
                        return;
                    }
                    if (track && State.autoSkipOnError && State.playbackOrder.length > 1) AudioAdapter.handlePlaybackFailure(State.playbackRequestId, track.fileName || track.title, e);
                    else { console.error("Audio error", e); UI.showToast("Playback error occurred", "error"); Player.pause(); }
                });
                AudioAdapter.setupMediaSession();
                const refreshScreenWakeLock = () => {
                    if (State.keepScreenAwake && State.isFullPlayerOpen && document.visibilityState === 'visible') {
                        AudioAdapter.setWakeLock(true);
                    }
                };
                document.addEventListener('visibilitychange', refreshScreenWakeLock);
                window.addEventListener('orientationchange', refreshScreenWakeLock, {passive:true});
                window.screen?.orientation?.addEventListener?.('change', refreshScreenWakeLock);
                window.addEventListener('resize', refreshScreenWakeLock, {passive:true});
                window.addEventListener('focus', () => Player.syncNowPlaying?.());
                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState === 'visible') {
                        Player.syncNowPlaying?.();
                        if (State.isPlaying) AudioAdapter.resumeContext();
                        AudioAdapter.setupMediaSession();
                    } else {
                        // The page may be frozen or killed next: persist position and queue now.
                        try { StorageAdapter.flushSettings(); } catch (_) {}
                    }
                });
                window.addEventListener('online', () => { if (State.isPlaying || AudioAdapter.audio.readyState < 3) AudioAdapter.armStallWatchdog(); });
                window.addEventListener('pagehide', () => {
                    try { StorageAdapter.flushSettings(); } catch (_) {}
                    if (State.stopOnPageHide) AudioAdapter.pause();
                });
                AudioAdapter.setWakeLock(State.keepScreenAwake);
            },
            /* Once createMediaElementSource() has run the element is routed through Web Audio for good. From then on the
               stream must keep its CORS attribute, otherwise a cross-origin source plays back as silence. */
            requiresWebAudio: () => !!(
                AudioAdapter.source ||
                State.visualizerMode !== 'off' || State.loudnessControl || State.crossfade ||
                (Array.isArray(State.eqBands) && State.eqBands.some(value => Math.abs(Number(value) || 0) > 0))
            ),
            /* Never await this: on iOS a resume() of an interrupted context can stay pending for a long time,
               and awaiting it before audio.play() both delays playback and spends the user gesture. */
            resumeContext: () => {
                const ctx = AudioAdapter.ctx;
                if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
                try { ctx.resume().catch(() => {}); } catch (_) {}
            },
            /* Track changes keep the element "playing" in the eyes of the OS: pausing between songs makes Android and iOS
               demote or drop the media notification, after which lock-screen buttons stop responding. */
            holdForTransition: () => {
                AudioAdapter.transitioning = true;
                clearTimeout(AudioAdapter._transitionTimer);
                AudioAdapter._transitionTimer = setTimeout(() => { if (AudioAdapter.transitioning) AudioAdapter.settlePaused(); }, 20000);
                try { AudioAdapter.audio.pause(); } catch (_) {}
            },
            endTransition: () => { AudioAdapter.transitioning = false; clearTimeout(AudioAdapter._transitionTimer); },
            /* Single place that reconciles state when playback really is paused. */
            settlePaused: () => {
                AudioAdapter.endTransition();
                const audio = AudioAdapter.audio;
                State.isPlaying = false;
                const pausedTime = Number(audio.currentTime);
                if (Number.isFinite(pausedTime) && pausedTime >= 0) State.currentTime = pausedTime;
                State.resumePosition = State.currentTime;
                UI.updatePlayPause(); AudioAdapter.stopVisualizerLoop(); window.MujicPiP?.sync?.();
                try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'; } catch (_) {}
                Stats.flush();
                if (State.resumePlayback && State.currentTrackId) { State.lastPositionSave = Date.now(); StorageAdapter.saveSettings(); }
                if (window.OnlineWorkspace && State.currentTrackId) OnlineWorkspace.saveQueueSnapshot(Player.getCurrentTrack()?.source === 'machhar-online' ? 'online' : 'offline');
            },
            /* A stream that stays in "waiting" (expired signed URL, dropped connection) is reloaded once at the same position. */
            armStallWatchdog: () => {
                clearTimeout(AudioAdapter._stallTimer);
                const audio = AudioAdapter.audio;
                if (audio.paused || State.playbackSourceMode !== 'online') return;
                AudioAdapter._stallTimer = setTimeout(() => {
                    const track = Player.getCurrentTrack();
                    if (!track || audio.paused || audio.readyState >= 3 || AudioAdapter.remoteAttemptInProgress) return;
                    if (AudioAdapter._stallTrackId === track.id && Date.now() - AudioAdapter._stallAt < 30000) return;
                    AudioAdapter._stallTrackId = track.id; AudioAdapter._stallAt = Date.now();
                    Player.startCurrentTrack({ recovery: true, refreshStream: true, preserveTime: true });
                }, 9000);
            },
            clearStallWatchdog: () => clearTimeout(AudioAdapter._stallTimer),
            applySettings: () => {
                AudioAdapter.audio.volume = State.muted ? 0 : State.volume;
                AudioAdapter.audio.playbackRate = State.playbackRate;
                try { AudioAdapter.audio.preservesPitch = State.preservePitch !== false && !State.varispeed; } catch (e) { Utils.warn(e); }
                try { AudioAdapter.audio.webkitPreservesPitch = State.preservePitch !== false && !State.varispeed; } catch (e) { Utils.warn(e); }
                if (AudioAdapter.requiresWebAudio()) {
                    AudioAdapter.initWebAudio().then(() => { AudioAdapter.applyEQ(); AudioAdapter.applyAudioEffects(); }).catch(()=>{});
                } else {
                    AudioAdapter.applyEQ(); AudioAdapter.applyAudioEffects();
                }
            },
            initWebAudio: async () => {
                if(AudioAdapter.ctx) { AudioAdapter.resumeContext(); return; }
                try {
                    AudioAdapter.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
                    AudioAdapter.ctx.addEventListener('statechange', () => { if (State.isPlaying && AudioAdapter.ctx.state !== 'running') AudioAdapter.resumeContext(); });
                    AudioAdapter.source = AudioAdapter.ctx.createMediaElementSource(AudioAdapter.audio);
                    const defs = [
                        { type: 'lowshelf', frequency: 60, Q: 0.7 },
                        { type: 'peaking', frequency: 230, Q: 1.0 },
                        { type: 'peaking', frequency: 910, Q: 1.0 },
                        { type: 'peaking', frequency: 3600, Q: 1.0 },
                        { type: 'highshelf', frequency: 14000, Q: 0.7 }
                    ];
                    let previous = AudioAdapter.source;
                    AudioAdapter.eqFilters = defs.map(def => {
                        const f = AudioAdapter.ctx.createBiquadFilter();
                        f.type = def.type; f.frequency.value = def.frequency; f.Q.value = def.Q;
                        previous.connect(f); previous = f; return f;
                    });
                    AudioAdapter.analyser=AudioAdapter.ctx.createAnalyser(); AudioAdapter.analyser.fftSize=256; AudioAdapter.analyser.smoothingTimeConstant=.86;
                    AudioAdapter.compressor = AudioAdapter.ctx.createDynamicsCompressor();
                    AudioAdapter.masterGain = AudioAdapter.ctx.createGain();
                    AudioAdapter.masterGain.gain.value = 1;
                    previous.connect(AudioAdapter.analyser);
                    AudioAdapter.analyser.connect(AudioAdapter.compressor);
                    AudioAdapter.compressor.connect(AudioAdapter.masterGain);
                    AudioAdapter.masterGain.connect(AudioAdapter.ctx.destination);
                    AudioAdapter.applyEQ(); AudioAdapter.applyAudioEffects(); AudioAdapter.resizeVisualizer(); AudioAdapter.drawVisualizerFrame();
                    AudioAdapter.resumeContext();
                } catch(e) { console.warn("Web Audio API failed/unsupported", e); }
            },
            applyAudioEffects: () => {
                const c = AudioAdapter.compressor;
                if (c) {
                    if (State.loudnessControl) {
                        const profile = { soft: { threshold:-12, knee:22, ratio:1.5, attack:.008, release:.25 }, balanced: { threshold:-18, knee:18, ratio:2.2, attack:.004, release:.18 }, strong: { threshold:-24, knee:12, ratio:3.5, attack:.003, release:.14 } }[State.loudnessLevel] || { threshold:-18, knee:18, ratio:2.2, attack:.004, release:.18 };
                        c.threshold.setTargetAtTime(profile.threshold, AudioAdapter.ctx.currentTime, .04);
                        c.knee.setTargetAtTime(profile.knee, AudioAdapter.ctx.currentTime, .04);
                        c.ratio.setTargetAtTime(profile.ratio, AudioAdapter.ctx.currentTime, .04);
                        c.attack.setTargetAtTime(profile.attack, AudioAdapter.ctx.currentTime, .04);
                        c.release.setTargetAtTime(profile.release, AudioAdapter.ctx.currentTime, .04);
                    } else {
                        c.threshold.setTargetAtTime(0, AudioAdapter.ctx.currentTime, .04);
                        c.knee.setTargetAtTime(0, AudioAdapter.ctx.currentTime, .04);
                        c.ratio.setTargetAtTime(1, AudioAdapter.ctx.currentTime, .04);
                    }
                }
            },
            fadeMaster: (target, durationMs = 180) => new Promise(resolve => {
                const gain = AudioAdapter.masterGain, ctx = AudioAdapter.ctx;
                if (!gain || !ctx || ctx.state !== 'running' || !gain.gain.linearRampToValueAtTime) return resolve(false);
                try {
                    const now = ctx.currentTime; const p = gain.gain;
                    const current = Number.isFinite(p.value) ? p.value : 1;
                    p.cancelScheduledValues(now); p.setValueAtTime(current, now);
                    p.linearRampToValueAtTime(Math.max(0,Math.min(1,target)), now + Math.max(20,durationMs)/1000);
                    setTimeout(() => resolve(true), Math.max(20,durationMs));
                } catch(e) { resolve(false); }
            }),
            maybeSkipSilence: () => {
                if (!State.skipSilence || !State.isPlaying || !AudioAdapter.analyser || !State.duration) { AudioAdapter.silenceStart = 0; return; }
                const now = Date.now(); if (now - AudioAdapter.lastSilenceCheck < 450) return; AudioAdapter.lastSilenceCheck = now;
                if (State.currentTime < 5 || State.currentTime > State.duration - 3) { AudioAdapter.silenceStart = 0; return; }
                try {
                    const data = new Uint8Array(AudioAdapter.analyser.fftSize); AudioAdapter.analyser.getByteTimeDomainData(data);
                    let sum = 0; for (let i=0;i<data.length;i++){ const x=(data[i]-128)/128; sum += x*x; }
                    const rms = Math.sqrt(sum / data.length);
                    if (rms < .006) {
                        if (!AudioAdapter.silenceStart) AudioAdapter.silenceStart = now;
                        const holdMs = State.instantSkipSilence ? 700 : 2100;
                        if (now - AudioAdapter.silenceStart > holdMs && State.currentTime - (AudioAdapter.lastSilenceSeek || 0) > 2) {
                            AudioAdapter.lastSilenceSeek = State.currentTime; AudioAdapter.silenceStart = 0;
                            AudioAdapter.seek(Math.min(State.duration - 1, State.currentTime + (State.instantSkipSilence ? 1.25 : .85)));
                        }
                    } else AudioAdapter.silenceStart = 0;
                } catch(e) { AudioAdapter.silenceStart = 0; }
            },
            setWakeLock: async (enabled = State.keepScreenAwake) => {
                const shouldHold = Boolean(enabled && State.keepScreenAwake && State.isFullPlayerOpen && document.visibilityState === 'visible');
                if (!shouldHold) {
                    const held = AudioAdapter.wakeLock;
                    AudioAdapter.wakeLock = null;
                    try { await held?.release(); } catch (e) { Utils.warn(e); }
                    return;
                }
                if (!('wakeLock' in navigator)) return;
                if (AudioAdapter.wakeLock && !AudioAdapter.wakeLock.released) return;
                if (AudioAdapter.wakeLockRequest) return AudioAdapter.wakeLockRequest;
                AudioAdapter.wakeLockRequest = (async () => {
                    let lock = null;
                    try {
                        lock = await navigator.wakeLock.request('screen');
                        const stillNeeded = Boolean(State.keepScreenAwake && State.isFullPlayerOpen && document.visibilityState === 'visible');
                        if (!stillNeeded) { await lock.release(); return; }
                        AudioAdapter.wakeLock = lock;
                        lock.addEventListener('release', () => {
                            if (AudioAdapter.wakeLock === lock) AudioAdapter.wakeLock = null;
                            if (State.keepScreenAwake && State.isFullPlayerOpen && document.visibilityState === 'visible') {
                                window.setTimeout(() => AudioAdapter.setWakeLock(true), 120);
                            }
                        });
                    } catch (e) {
                        if (State.keepScreenAwake && State.isFullPlayerOpen && Date.now()-AudioAdapter.wakeLockToastAt>10000) { AudioAdapter.wakeLockToastAt=Date.now(); UI.showToast('Screen wake lock is unavailable in this browser.', 'info'); }
                    } finally {
                        AudioAdapter.wakeLockRequest = null;
                    }
                })();
                return AudioAdapter.wakeLockRequest;
            },
            handlePlaybackFailure: (requestId, trackName, err) => {
                if (requestId !== State.playbackRequestId) return;
                console.warn('Unable to play track', trackName, err);
                if (State.autoSkipOnError && State.playbackOrder.length > 1 && State.autoSkipErrorTrackId !== State.currentTrackId) {
                    State.autoSkipErrorTrackId = State.currentTrackId;
                    UI.showToast(`Skipping unsupported file: ${trackName}`, 'info');
                    setTimeout(() => { if (requestId === State.playbackRequestId) Player.next({ skipTransition: true }); }, 0);
                } else {
                    UI.showToast(`Unable to play this ${Utils.getAudioExtension(trackName)} format in this browser.`, 'error');
                }
            },
            playBlob: async (blob, trackName='audio', requestId=State.playbackRequestId, fadeIn=false) => {
                if(requestId!==State.playbackRequestId) return false;
                if(AudioAdapter.currentObjectUrl) URL.revokeObjectURL(AudioAdapter.currentObjectUrl);
                AudioAdapter.currentObjectUrl=URL.createObjectURL(blob); AudioAdapter.audio.preload='auto'; AudioAdapter.audio.src=AudioAdapter.currentObjectUrl;
                if (AudioAdapter.requiresWebAudio()) { try { await AudioAdapter.initWebAudio(); } catch (e) { Utils.warn(e); } }
                if(requestId!==State.playbackRequestId) return false;
                if (AudioAdapter.masterGain) { try { const now=AudioAdapter.ctx.currentTime; AudioAdapter.masterGain.gain.cancelScheduledValues(now); AudioAdapter.masterGain.gain.setValueAtTime(fadeIn ? 0 : 1, now); } catch (e) { Utils.warn(e); } }
                try{ await AudioAdapter.audio.play(); if(requestId!==State.playbackRequestId) return false; AudioAdapter.audio.dataset.mujicTrackId=String(State.currentTrackId || ''); if (fadeIn) AudioAdapter.fadeMaster(1,220); return true; }
                catch(e){ AudioAdapter.handlePlaybackFailure(requestId, trackName, e); return false; }
            },
            playRemote: async (url, trackName='streaming track', requestId=State.playbackRequestId, fadeIn=false) => {
                if (requestId !== State.playbackRequestId || !url) return false;
                const audio = AudioAdapter.audio;
                const attemptToken = ++AudioAdapter.remoteAttemptToken;
                AudioAdapter.remoteAttemptInProgress = true;
                AudioAdapter.lastRemoteError = null;
                let cleanupReady = () => {};
                if (AudioAdapter.currentObjectUrl) { URL.revokeObjectURL(AudioAdapter.currentObjectUrl); AudioAdapter.currentObjectUrl = null; }
                try {
                    audio.pause();
                    // CORS mode is only necessary when Web Audio must inspect the media. For
                    // ordinary playback, forcing anonymous CORS can reject valid proxy streams.
                    if (AudioAdapter.requiresWebAudio()) audio.crossOrigin = 'anonymous';
                    else audio.removeAttribute('crossorigin');
                    audio.preload = 'auto';
                    audio.removeAttribute('src');
                    audio.load();
                    const ready = new Promise((resolve, reject) => {
                        let settled = false;
                        const finish = (error) => {
                            if (settled) return;
                            settled = true;
                            clearTimeout(timer);
                            audio.removeEventListener('canplay', onReady);
                            audio.removeEventListener('loadeddata', onReady);
                            audio.removeEventListener('error', onError);
                            cleanupReady = () => {};
                            if (error) reject(error); else resolve(true);
                        };
                        const onReady = () => { if (audio.readyState >= 3) finish(); };
                        const onError = () => {
                            const mediaError = audio.error;
                            const error = new Error(mediaError?.message || `Media source failed (code ${mediaError?.code || 'unknown'}).`);
                            error.name = mediaError?.code === 4 ? 'NotSupportedError' : 'MediaSourceError';
                            error.mediaCode = mediaError?.code || 0;
                            finish(error);
                        };
                        const timer = setTimeout(() => finish(new Error('Timed out waiting for audio data from this stream.')), 7500);
                        cleanupReady = () => finish(new Error('Stream attempt cancelled.'));
                        audio.addEventListener('canplay', onReady);
                        audio.addEventListener('loadeddata', onReady);
                        audio.addEventListener('error', onError);
                        onReady();
                    });
                    ready.catch(() => {}); // play() may reject before the readiness promise is awaited.
                    audio.src = url;
                    audio.load();
                    if (AudioAdapter.requiresWebAudio()) {
                        try { await AudioAdapter.initWebAudio(); }
                        catch (error) { Utils.warn(error); }
                    }
                    if (requestId !== State.playbackRequestId) throw new DOMException('Playback request superseded.', 'AbortError');
                    if (AudioAdapter.masterGain) {
                        try { const now=AudioAdapter.ctx.currentTime; AudioAdapter.masterGain.gain.cancelScheduledValues(now); AudioAdapter.masterGain.gain.setValueAtTime(fadeIn ? 0 : 1, now); }
                        catch (error) { Utils.warn(error); }
                    }
                    // A play() resolution alone is not proof that the URL returned audio. Wait
                    // until the element can actually produce data before treating it as playing.
                    await audio.play();
                    await ready;
                    if (requestId !== State.playbackRequestId || attemptToken !== AudioAdapter.remoteAttemptToken) throw new DOMException('Playback request superseded.', 'AbortError');
                    audio.dataset.mujicTrackId = String(State.currentTrackId || '');
                    if (fadeIn) AudioAdapter.fadeMaster(1, 220);
                    return true;
                } catch (error) {
                    AudioAdapter.lastRemoteError = error;
                    cleanupReady();
                    if (requestId === State.playbackRequestId && attemptToken === AudioAdapter.remoteAttemptToken) {
                        try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (_) {}
                        delete audio.dataset.mujicTrackId;
                        State.isPlaying = false;
                        State.currentTime = 0; State.duration = 0; State.resumePosition = 0;
                        UI.updatePlayPause(); UI.updateProgress(); UI.updateDuration();
                    }
                    if (error?.name !== 'AbortError') console.warn(`Online stream candidate failed for ${trackName}:`, error);
                    return false;
                } finally {
                    cleanupReady();
                    if (attemptToken === AudioAdapter.remoteAttemptToken) AudioAdapter.remoteAttemptInProgress = false;
                }
            },
            play: async () => {
                try {
                    if (AudioAdapter.requiresWebAudio() && !AudioAdapter.ctx) AudioAdapter.initWebAudio();
                    AudioAdapter.resumeContext();
                    if (AudioAdapter.masterGain && AudioAdapter.ctx) { const p = AudioAdapter.masterGain.gain; p.cancelScheduledValues(AudioAdapter.ctx.currentTime); p.setTargetAtTime(1, AudioAdapter.ctx.currentTime, .025); }
                    await AudioAdapter.audio.play();
                } catch (e) {
                    if (e?.name === 'AbortError') return; // superseded by a newer load()
                    console.warn('Play resume failed', e);
                    // The element lost its source (OS reclaimed it) or the stream died: rebuild the current track at the same position.
                    if (e?.name === 'NotSupportedError' || e?.name === 'NetworkError' || AudioAdapter.audio.error) Player.startCurrentTrack({ recovery: true, refreshStream: true, preserveTime: true });
                    else if (e?.name === 'NotAllowedError') UI.showToast('Tap play again to allow audio.', 'info');
                }
            },
            pause: () => {
                AudioAdapter.endTransition(); AudioAdapter.clearStallWatchdog();
                // An already-paused element fires no 'pause' event, so reconcile state ourselves (e.g. the next track failed to load).
                if (AudioAdapter.audio.paused) { if (State.isPlaying) AudioAdapter.settlePaused(); }
                else AudioAdapter.audio.pause();
            },
            seek: (time) => {
                const target = Number(time);
                if (!Number.isFinite(target)) return;
                const audio = AudioAdapter.audio;
                const actualDuration = Number(audio.duration);
                const stateDuration = Number(State.duration);
                const duration = Number.isFinite(actualDuration) && actualDuration > 0 ? actualDuration : stateDuration;
                const clamped = Math.max(0, Number.isFinite(duration) && duration > 0 ? Math.min(target, Math.max(0, duration - 0.05)) : target);
                try { audio.currentTime = clamped; } catch (_) { return; }
                State.currentTime = Number(audio.currentTime) || clamped;
                State.resumePosition = State.currentTime;
                AudioAdapter.updateMediaSessionPosition(true);
                window.MujicPiP?.sync?.();
            },
            setVolume: (v, { persist = true } = {}) => {
                v = Math.max(0, Math.min(1, Number(v) || 0));
                State.volume = v; if (v > 0) State.previousVolume = v; State.muted = v === 0;
                AudioAdapter.audio.volume = v; UI.updateVolumeUI();
                if (persist) { clearTimeout(AudioAdapter._volumeSaveTimer); AudioAdapter._volumeSaveTimer = setTimeout(() => StorageAdapter.saveSettings().catch?.(() => {}), 250); }
                if (v === 0 && State.pauseWhenMuted) AudioAdapter.pause();
            },
            toggleMute: () => { 
                State.muted = !State.muted; if(!State.muted && State.volume === 0) State.volume = State.previousVolume || 1;
                AudioAdapter.audio.volume = State.muted ? 0 : State.volume; StorageAdapter.saveSettings(); UI.updateVolumeUI();
                if (State.muted && State.pauseWhenMuted) AudioAdapter.pause();
            },
            getMediaSeekOffset: () => {
                const now = Date.now();
                if (State.progressiveSeek) AudioAdapter.progressiveSeekCount = now - AudioAdapter.lastMediaSeekAt < 2400 ? Math.min(8, AudioAdapter.progressiveSeekCount + 1) : 0;
                else AudioAdapter.progressiveSeekCount = 0;
                AudioAdapter.lastMediaSeekAt = now;
                return (Number(State.seekStep) || 10) + (State.progressiveSeek ? AudioAdapter.progressiveSeekCount * 5 : 0);
            },
            setWaveformStyle: (style) => {
                const valid = ['default','wavy','slim','squiggly'];
                if (style === 'off') {
                    State.visualizerMode = 'off'; StorageAdapter.saveSettings();
                    UI.updateWaveformStyleUI(); UI.updateVisualizerUI(); AudioAdapter.stopVisualizerLoop(); AudioAdapter.resizeVisualizer();
                    const canvas=document.getElementById('scrubber-visualizer');
                    if(canvas){const ctx=canvas.getContext('2d');if(ctx)ctx.clearRect(0,0,canvas.width,canvas.height);canvas.style.display='none';}
                    UI.closeSheets(); return;
                }
                State.waveformStyle = valid.includes(style) ? style : 'wavy';
                State.visualizerMode = 'wave'; StorageAdapter.saveSettings(); UI.updateWaveformStyleUI(); UI.updateVisualizerUI(); AudioAdapter.resizeVisualizer();
                const miniVisible = !!document.getElementById('mini-player')?.classList.contains('visible');
                if (State.isFullPlayerOpen || miniVisible || State.isPlaying) AudioAdapter.initWebAudio().then(() => {
                    AudioAdapter.resizeVisualizer(); UI.updateVisualizerUI(); AudioAdapter.renderScrubberVisualizerFrame();
                    if (AudioAdapter.visualizerShouldRun()) AudioAdapter.startVisualizerLoop();
                }).catch(() => UI.showToast('Audio Waveform is unavailable in this browser.', 'info'));
                UI.closeSheets();
            },
            setPlaybackRate: (r) => { 
                State.playbackRate = parseFloat(r); AudioAdapter.audio.playbackRate = State.playbackRate;
                try { AudioAdapter.audio.preservesPitch = State.preservePitch !== false && !State.varispeed; } catch (e) { Utils.warn(e); }
                try { AudioAdapter.audio.webkitPreservesPitch = State.preservePitch !== false && !State.varispeed; } catch (e) { Utils.warn(e); }
                document.getElementById('speed-status-label').innerText = r + 'x'; StorageAdapter.saveSettings(); UI.closeSheets();
            },
            setEQ: (mode) => {
                const presets = { off:[0,0,0,0,0], low:[3,0,0,0,0], med:[6,1,0,0,0], high:[9,2,0,0,0] };
                State.eq = mode; State.eqPreset = mode === 'off' ? 'flat' : 'custom'; State.eqBands = [...(presets[mode] || presets.off)];
                AudioAdapter.applyEQ(); UI.updateEQUI(); StorageAdapter.saveSettings(); UI.closeSheets();
            },
            setEQPreset: (preset) => {
                const presets = {
                    flat:[0,0,0,0,0], bass:[6,2,0,0,-1], vocal:[-2,2,4,3,-1],
                    rock:[4,2,-1,2,4], treble:[-2,-1,0,3,6]
                };
                State.eqPreset = preset; State.eq = preset === 'flat' ? 'off' : preset; State.eqBands = [...(presets[preset] || presets.flat)];
                AudioAdapter.applyEQ(); UI.updateEQUI(); StorageAdapter.saveSettings();
            },
            setEQBand: (index, value) => {
                const i = Number(index); if (i < 0 || i > 4) return;
                State.eqBands[i] = Math.max(-12, Math.min(12, Number(value) || 0)); State.eq = 'custom'; State.eqPreset = 'custom';
                AudioAdapter.applyEQ(); UI.updateEQUI(); StorageAdapter.saveSettings();
            },
            applyEQ: () => {
                if(!AudioAdapter.eqFilters || AudioAdapter.eqFilters.length === 0) return;
                const bands = Array.isArray(State.eqBands) && State.eqBands.length === 5 ? State.eqBands : [0,0,0,0,0];
                AudioAdapter.eqFilters.forEach((f, i) => { f.gain.value = Number(bands[i]) || 0; });
            },
            resizeVisualizer: () => {
                const dpr=(State.lowEndModeActive || State.lowEndMode) ? 1 : Math.min(window.devicePixelRatio||1,1.5);
                [document.getElementById('scrubber-visualizer'), document.getElementById('mini-visualizer')].filter(Boolean).forEach(sc => {
                    const rect=sc.getBoundingClientRect();
                    const cssWidth=Math.max(1,Math.floor(rect.width || sc.parentElement?.clientWidth || 1));
                    const cssHeight = sc.id === 'mini-visualizer' ? 9 : (State.waveformStyle === 'default' ? 28 : 18);
                    const pixelWidth=Math.max(1,Math.floor(cssWidth*dpr));
                    const pixelHeight=Math.max(1,Math.floor(cssHeight*dpr));
                    if(sc.width!==pixelWidth) sc.width=pixelWidth;
                    if(sc.height!==pixelHeight) sc.height=pixelHeight;
                    sc.style.height=`${cssHeight}px`;
                });
            },
            visualizerShouldRun: () => {
                const miniVisible=!!document.getElementById('mini-player')?.classList.contains('visible');
                return !!(State.visualizerMode === 'wave' && State.isPlaying && AudioAdapter.analyser && (State.isFullPlayerOpen || miniVisible));
            },
            stopVisualizerLoop: () => {
                if(AudioAdapter.visualizerRAF){ cancelAnimationFrame(AudioAdapter.visualizerRAF); AudioAdapter.visualizerRAF=0; }
                AudioAdapter.visualizerLastFrameAt=0;
                const fullVisible=State.isFullPlayerOpen;
                const miniVisible=!!document.getElementById('mini-player')?.classList.contains('visible');
                if(State.visualizerMode !== 'off' && AudioAdapter.analyser && (fullVisible || miniVisible)) AudioAdapter.renderScrubberVisualizerFrame();
                else {
                    [document.getElementById('scrubber-visualizer'), document.getElementById('mini-visualizer')].filter(Boolean).forEach(sc=>{ const x=sc.getContext('2d'); if(x) x.clearRect(0,0,sc.width,sc.height); });
                }
            },
            renderScrubberVisualizerFrame: () => {
                [document.getElementById('scrubber-visualizer'), document.getElementById('mini-visualizer')].filter(Boolean).forEach(canvas => AudioAdapter.renderSingleWaveformCanvas(canvas));
            },
            renderSingleWaveformCanvas: (c) => {
                if (!c) return;
                const ctx = c.getContext('2d'); if (!ctx) return;
                const isMini = c.id === 'mini-visualizer';
                const canvasVisible = isMini ? !!document.getElementById('mini-player')?.classList.contains('visible') : State.isFullPlayerOpen;
                const effectEnabled = !!(canvasVisible && State.visualizerMode === 'wave' && AudioAdapter.analyser);
                const rect = c.getBoundingClientRect();
                const w = Math.max(1, rect.width || c.clientWidth || 1), h = Math.max(1, rect.height || c.clientHeight || 1);
                ctx.setTransform(c.width / w, 0, 0, c.height / h, 0, 0);
                ctx.clearRect(0, 0, w, h);
                if (c.parentElement && !isMini) c.parentElement.classList.toggle('wave-live', effectEnabled);
                if (!effectEnabled || !State.duration) return;

                const bank = AudioAdapter._wf || (AudioAdapter._wf = {});
                const st = bank[c.id] || (bank[c.id] = { p: -1, last: 0, phase: 0, lift: 1, env: 0, accent: '#fff', accentAt: 0 });
                const now = performance.now();
                const dt = st.last ? Math.min(0.05, (now - st.last) / 1000) : 1 / 60;
                st.last = now;
                if (now - st.accentAt > 400) {
                    st.accent = getComputedStyle(document.body).getPropertyValue('--accent-color').trim() || '#fff';
                    st.accentAt = now;
                }

                const dur = Number(State.duration) || 1;
                const live = Number(AudioAdapter.audio.currentTime);
                const target = Math.max(0, Math.min(1, (Number.isFinite(live) ? live : Number(State.currentTime) || 0) / dur));
                const playing = !!State.isPlaying;
                if (st.p < 0 || !playing || Math.abs(target - st.p) > 0.02) st.p = target;
                else {
                    st.p += dt * (AudioAdapter.audio.playbackRate || 1) / dur;
                    st.p += (target - st.p) * (1 - Math.exp(-dt * 8));
                }

                const R = isMini ? 0 : 6.5;
                const x1 = Math.max(R, Math.min(w - R, st.p * w));
                const mid = h / 2;
                const style = ['default', 'wavy', 'slim', 'squiggly'].includes(State.waveformStyle) ? State.waveformStyle : 'wavy';
                ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = 1;

                if (x1 < w) {
                    ctx.strokeStyle = 'rgba(255,255,255,.24)'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.moveTo(x1, mid); ctx.lineTo(w, mid); ctx.stroke();
                }

                let freq = null;
                if (playing && AudioAdapter.analyser) {
                    const an = AudioAdapter.analyser;
                    freq = (AudioAdapter.visualizerFreqData && AudioAdapter.visualizerFreqData.length === an.frequencyBinCount)
                        ? AudioAdapter.visualizerFreqData : (AudioAdapter.visualizerFreqData = new Uint8Array(an.frequencyBinCount));
                    an.getByteFrequencyData(freq);
                    const n = Math.min(12, freq.length); let e = 0;
                    for (let i = 0; i < n; i++) e += freq[i] / 255;
                    st.env += (Math.min(1, e / n * 1.35) - st.env) * (1 - Math.exp(-dt * 6));
                } else {
                    st.env += (0 - st.env) * (1 - Math.exp(-dt * 4));
                }

                ctx.strokeStyle = st.accent;
                if (style === 'default') {
                    const spacingTarget = isMini ? 3.6 : 6.4;
                    const barCount = Math.max(1, Math.floor(x1 / spacingTarget));
                    const spacing = x1 / barCount;
                    const barWidth = Math.max(isMini ? 1 : 1.4, Math.min(isMini ? 1.6 : 3.2, spacing * .58));
                    ctx.lineWidth = barWidth;
                    for (let i = 0; i < barCount; i++) {
                        const x = spacing * (i + .5);
                        const shape = Math.max(.12, Math.min(1,
                            .53 + .23 * Math.sin(i * .73) + .16 * Math.cos(i * .37 + 1.1) + .08 * Math.sin(i * 1.91)));
                        const bin = freq && freq.length ? freq[Math.min(freq.length - 1, Math.floor(i / Math.max(1, barCount) * freq.length))] / 255 : shape;
                        const energy = playing ? (shape * .42 + bin * .58) : shape;
                        const halfHeight = Math.max(isMini ? .8 : 1.2, Math.min(h * .47, h * (.12 + energy * .35) * st.lift * (1 + st.env * .22)));
                        ctx.beginPath(); ctx.moveTo(x, mid - halfHeight); ctx.lineTo(x, mid + halfHeight); ctx.stroke();
                    }
                } else {
                    const cfg = style === 'squiggly' ? { len: 30, amp: .21, lw: 1.9, spd: 4.2, h2: .32 }
                              : style === 'slim'     ? { len: 64, amp: .10, lw: 1.35, spd: 2.6, h2: 0 }
                              :                        { len: 46, amp: .17, lw: 1.8, spd: 3.2, h2: 0 };
                    st.phase += playing ? dt * cfg.spd : 0;
                    st.lift += ((playing ? 1 : .6) - st.lift) * (1 - Math.exp(-dt * 5));
                    const A = Math.min(h * .24, h * cfg.amp * st.lift * (1 + st.env * .25)) / (1 + cfg.h2);
                    const k = Math.PI * 2 / cfg.len;
                    const tIn = Math.min(10, x1 * .35), tOut = Math.min(26, x1 * .65);
                    const ss = (a, b) => { if (a <= 0) return 0; if (b <= 0) return 1; const t = Math.min(1, a / b); return t * t * (3 - 2 * t); };
                    const step = (State.lowEndModeActive || State.lowEndMode) ? 3 : 1.5;
                    ctx.lineWidth = cfg.lw; ctx.beginPath();
                    for (let x = 0; ; x += step) {
                        const xx = Math.min(x, x1);
                        const env = ss(xx, tIn) * ss(x1 - xx, tOut);
                        const y = mid + (Math.sin(k * xx - st.phase) + cfg.h2 * Math.sin(k * 1.9 * xx - st.phase * 1.35)) * A * env;
                        if (x === 0) ctx.moveTo(xx, y); else ctx.lineTo(xx, y);
                        if (x >= x1) break;
                    }
                    ctx.stroke();
                }

                if (!isMini) {
                    ctx.fillStyle = st.accent;
                    ctx.beginPath(); ctx.arc(x1, mid, R, 0, Math.PI * 2); ctx.fill();
                }
            },
            startVisualizerLoop: () => {
                if(AudioAdapter.visualizerRAF || !AudioAdapter.visualizerShouldRun()) return;
                const frame=(timestamp=0)=>{
                    AudioAdapter.visualizerRAF=0;
                    if(!AudioAdapter.visualizerShouldRun()){ AudioAdapter.stopVisualizerLoop(); return; }
                    const frameInterval = (State.lowEndModeActive || State.lowEndMode) ? 50 : 33;
                    if (!AudioAdapter.visualizerLastFrameAt || timestamp - AudioAdapter.visualizerLastFrameAt >= frameInterval) {
                        AudioAdapter.visualizerLastFrameAt=timestamp;
                        AudioAdapter.renderScrubberVisualizerFrame();
                    }
                    AudioAdapter.visualizerRAF=requestAnimationFrame(frame);
                };
                AudioAdapter.visualizerRAF=requestAnimationFrame(frame);
            },
            drawVisualizerFrame: () => {
                if (!AudioAdapter.analyser || State.visualizerMode !== 'wave') { AudioAdapter.stopVisualizerLoop(); return; }
                AudioAdapter.resizeVisualizer(); AudioAdapter.renderScrubberVisualizerFrame();
                if (AudioAdapter.visualizerShouldRun()) AudioAdapter.startVisualizerLoop(); else AudioAdapter.stopVisualizerLoop();
            },
            promptOutputDevice: async () => {
                if(typeof navigator.mediaDevices === 'undefined' || typeof AudioAdapter.audio.setSinkId !== 'function') {
                    UI.showToast("Output selection not supported on this browser", "info"); UI.closeSheets(); return;
                }
                try {
                    const devices = await navigator.mediaDevices.enumerateDevices();
                    const audioOut = devices.filter(d => d.kind === 'audiooutput');
                    if(audioOut.length === 0) return UI.showToast("No external devices found", "info");
                    const current = AudioAdapter.audio.sinkId;
                    const currentIndex = audioOut.findIndex(d => d.deviceId === current);
                    const nextDevice = audioOut[(currentIndex + 1) % audioOut.length].deviceId;
                    await AudioAdapter.audio.setSinkId(nextDevice); UI.showToast("Output device updated", "speaker");
                } catch(e) { UI.showToast("Failed to list/change devices", "error"); }
                UI.closeSheets();
            },
            updateMediaSessionPosition: (force = false) => {
                if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setPositionState !== 'function') return;
                const nowMs = Date.now();
                if (!force && nowMs - (AudioAdapter._lastPositionPush || 0) < 1000) return;
                AudioAdapter._lastPositionPush = nowMs;
                const audio = AudioAdapter.audio;
                const rawDuration = Number(audio.duration);
                const duration = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : Number(State.duration);
                const currentTime = Number(audio.currentTime);
                const playbackRate = Number(audio.playbackRate) || Number(State.playbackRate) || 1;
                if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(currentTime) || currentTime < 0 || playbackRate <= 0) return;
                try { navigator.mediaSession.setPositionState({ duration, playbackRate, position: Math.min(currentTime, Math.max(0, duration - 0.001)) }); } catch (e) { Utils.warn(e); }
            },
            setupMediaSession: () => {
                if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setActionHandler !== 'function') return;
                // The OS/native PiP controls must call Player so UI state, queue state and audio stay in lockstep.
                const bind = (action, handler) => { try { navigator.mediaSession.setActionHandler(action, handler); } catch (_) {} };
                const seekBy = offset => {
                    const current = Number(AudioAdapter.audio.currentTime) || 0;
                    AudioAdapter.seek(current + offset);
                    State.currentTime = Number(AudioAdapter.audio.currentTime) || 0;
                    AudioAdapter.updateMediaSessionPosition(true); UI.updateProgress(); window.MujicPiP?.sync?.();
                };
                bind('play', () => { if (AudioAdapter.audio.paused || AudioAdapter.audio.ended) return Player.togglePlay(); });
                bind('pause', () => Player.pause());
                bind('stop', () => Player.pause());
                bind('previoustrack', () => Promise.resolve(Player.previous()).finally(() => window.MujicPiP?.sync?.()));
                bind('nexttrack', () => Promise.resolve(Player.next()).finally(() => window.MujicPiP?.sync?.()));
                bind('seekbackward', d => { const offset = State.progressiveSeek ? AudioAdapter.getMediaSeekOffset() : (Number(d?.seekOffset) || Number(State.seekStep) || 10); seekBy(-offset); });
                bind('seekforward', d => { const offset = State.progressiveSeek ? AudioAdapter.getMediaSeekOffset() : (Number(d?.seekOffset) || Number(State.seekStep) || 10); seekBy(offset); });
                bind('seekto', d => { if (Number.isFinite(Number(d?.seekTime))) { AudioAdapter.seek(Number(d.seekTime)); State.currentTime = Number(AudioAdapter.audio.currentTime) || 0; AudioAdapter.updateMediaSessionPosition(); UI.updateProgress(); window.MujicPiP?.sync?.(); } });
            },
            updateMediaSessionMeta: async (track) => {
                if (!('mediaSession' in navigator) || !track) return;
                const requestId = ++AudioAdapter.mediaMetadataRequestId;
                const trackId = String(track.id || '');
                try {
                    let artworkSrc = await ArtworkCache.getUrl(track, track.title);
                    // Artwork cache lookups can finish out of order. Never let an older track
                    // overwrite the Media Session metadata after the queue has moved on.
                    if (requestId !== AudioAdapter.mediaMetadataRequestId) return;
                    const current = Player.getCurrentTrack();
                    if (current && trackId && String(current.id) !== trackId) return;
                    const mime = track.pictureType || 'image/svg+xml';
                    navigator.mediaSession.metadata = new MediaMetadata({
                        title: track.title, artist: track.artist, album: track.album,
                        artwork: [
                            {src: artworkSrc, sizes: '96x96', type: mime},
                            {src: artworkSrc, sizes: '128x128', type: mime},
                            {src: artworkSrc, sizes: '192x192', type: mime},
                            {src: artworkSrc, sizes: '256x256', type: mime},
                            {src: artworkSrc, sizes: '384x384', type: mime},
                            {src: artworkSrc, sizes: '512x512', type: mime}
                        ]
                    });
                } catch(e) { console.warn("Failed to update media session meta", e); }
            }
        };

        const Player = {
            getTrackById: (id) => State.library.find(t => t.id === id) || OnlineMusic.getTrack(id),
            getCurrentTrack: () => {
                if (State.queueIndex < 0 || State.queueIndex >= State.playbackOrder.length) return null;
                const id = State.playbackOrder[State.queueIndex];
                return Player.getTrackById(id);
            },
            _generateShuffle: (arr, preserveCurrentId) => {
                let a = [...arr];
                if (preserveCurrentId) a = a.filter(id => id !== preserveCurrentId);
                for (let i = a.length - 1; i > 0; i--) { 
                    const j = Math.floor(Math.random() * (i + 1)); 
                    [a[i], a[j]] = [a[j], a[i]]; 
                }
                if (preserveCurrentId) a.unshift(preserveCurrentId);
                return a;
            },
            playContext: (contextList, startIndex = 0) => {
                if (!contextList || contextList.length === 0) return;
                State.queue = contextList.map(t => t.id);
                const startId = State.queue[startIndex];
                if (State.shuffle) { State.playbackOrder = Player._generateShuffle(State.queue, startId); State.queueIndex = 0; } 
                else { State.playbackOrder = [...State.queue]; State.queueIndex = startIndex; }
                Player.startCurrentTrack();
                if (contextList.some(track => track?.source === 'machhar-online') && window.OnlineWorkspace) OnlineWorkspace.saveQueueSnapshot('online');
            },
            shuffleContext: (contextList) => {
                if (!contextList || contextList.length === 0) return;
                State.queue = contextList.map(t => t.id); State.shuffle = true; 
                document.getElementById('shuffle-btn').classList.add('active-state');
                State.playbackOrder = Player._generateShuffle(State.queue, null); State.queueIndex = 0;
                Player.startCurrentTrack();
            },
            startCurrentTrack: async (startOptions = {}) => {
                const recoveryPosition = Math.max(0, Number(AudioAdapter.audio.currentTime) || Number(State.currentTime) || 0);
                const requestId = ++State.playbackRequestId;
                const track = Player.getCurrentTrack();
                if (!track) { AudioAdapter.pause(); return; }
                // Clear the prior audio binding until this request successfully attaches the new track.
                // This also prevents a stale same-track retry from leaving an old row highlighted.
                delete AudioAdapter.audio.dataset.mujicTrackId;
                if (!AudioAdapter.audio.paused) AudioAdapter.holdForTransition();
                UI.syncNowPlayingIndicators?.();
                const shouldRememberOnlineTrack = track.source === 'machhar-online' && State.currentTrackId !== track.id;
                
                if (State.currentTrackId && State.currentTrackId !== track.id && State.resumePlayback) {
                    State.resumePosition = State.currentTime;
                    State.lastPositionSave = Date.now();
                    StorageAdapter.saveSettings().catch(()=>{});
                }
                const storedResume=State.restoredPlaybackResume&&String(State.restoredPlaybackResume.trackId)===String(track.id)?State.restoredPlaybackResume:null;
                const restored=storedResume || (startOptions.preserveTime && recoveryPosition > 0 ? {trackId:track.id, position:recoveryPosition, duration:Number(State.duration)||0} : null);
                if (!startOptions.recovery) { AudioAdapter.remoteRecoveryTrackId = String(track.id || ''); AudioAdapter.remoteRecoveryAttempted = false; }
                State.restoredPlaybackResume=null;
                State.modeResumePendingTrackId=restored&&Number(restored.position)>0?track.id:null;
                if (String(State.currentTrackId ?? '') !== String(track.id ?? '')) {
                    // Keep optional lyric-card cleanup isolated from the critical playback path.
                    try { window.LyricsShare?.cancelSelection(); } catch (error) { console.warn('[Mujic] Lyrics-share cleanup failed; continuing playback.', error); }
                }
                State.currentTrackId = track.id;
                const restorePosition=restored?Math.max(0,Number(restored.position)||0):0;
                State.currentTime = restorePosition; State.duration = restored?Math.max(0,Number(restored.duration)||0):0; State.resumePosition = restorePosition; State.statsLastAudioTime = null; AudioAdapter._wf = null;
                UI.updateProgress(); UI.updateDuration(); AudioAdapter.updateMediaSessionMeta(track); window.MujicPiP?.sync?.();
                try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'; } catch (_) {}
                
                const isOnline = track.source === 'machhar-online';
                // Render the mini-player before stream resolution or IndexedDB reads complete.
                UI.updatePlayerMeta(track).catch(err => console.warn('Player metadata update failed', err));
                UI.showMiniPlayer();
                UI.setMiniPlayerBuffering?.(isOnline, track);
                UI.updateMiniNextUp?.();
                if (isOnline && State.playbackSourceMode !== 'online') {
                    // Stop the previous track and refresh the UI so the player never shows one song while state points at another.
                    AudioAdapter.pause();
                    UI.updatePlayerMeta(track).catch(() => {}); UI.showMiniPlayer(); UI.updatePlayPause(); UI.renderQueue();
                    UI.setMiniPlayerBuffering?.(false);
                    UI.showToast('Switch to streaming playback to play catalogue tracks.', 'info');
                    return;
                }
                if (isOnline) AudioAdapter.holdForTransition();
                let blob = null;
                if (!isOnline) {
                    try { blob = await StorageAdapter.getAudioBlob(track.id); }
                    catch (err) { console.warn('Storage fetch failed', err); }
                }
                if (requestId !== State.playbackRequestId) return;
                if (!isOnline && !blob) {
                    UI.updatePlayerMeta(track).catch(() => {}); UI.showMiniPlayer(); UI.renderQueue();
                    UI.showToast('Audio file not found or unavailable offline.', 'error');
                    Player.pause();
                    return;
                }

                if (!isOnline) {
                    State.history = State.history.filter(id => id !== track.id);
                    State.history.unshift(track.id);
                    if (State.history.length > 100) State.history.pop();
                }
                StorageAdapter.saveSettings();

                const fadeIn = !!State.transitionFadePending;
                State.transitionFadePending = false;
                UI.updateHighlights(false); UI.renderQueue();
                try {
                    let played = false;
                    if (isOnline) {
                        let candidates = await OnlineMusic.resolvePlaybackCandidates(track, {forceRefresh:Boolean(startOptions.refreshStream)});
                        if (requestId !== State.playbackRequestId) return;
                        const attempted = new Set();
                        const tryCandidates = async urls => {
                            for (const streamUrl of (urls || [])) {
                                if (!streamUrl || attempted.has(streamUrl)) continue;
                                attempted.add(streamUrl);
                                if (requestId !== State.playbackRequestId) return false;
                                played = await AudioAdapter.playRemote(streamUrl, track.fileName || track.title, requestId, fadeIn);
                                if (played) {
                                    OnlineMusic.markStreamWorking?.(track.id, streamUrl);
                                    return true;
                                }
                                if (AudioAdapter.lastRemoteError?.name === 'NotAllowedError') return false;
                            }
                            return false;
                        };
                        await tryCandidates(candidates);
                        // Signed CDN URLs can expire while catalogue metadata remains cached.
                        // Re-fetch song details once, then retry only newly discovered sources.
                        if (!played && requestId === State.playbackRequestId && AudioAdapter.lastRemoteError?.name !== 'NotAllowedError' && !startOptions.recovery) {
                            try {
                                candidates = await OnlineMusic.resolvePlaybackCandidates(track, {forceRefresh:true});
                                if (requestId !== State.playbackRequestId) return;
                                await tryCandidates(candidates);
                            } catch (refreshError) { console.warn('Refreshing the failed stream source did not work:', refreshError); }
                        }
                        if (!played) {
                            OnlineMusic.invalidateStream(track.id);
                            throw AudioAdapter.lastRemoteError || new Error('No usable audio stream could be loaded.');
                        }
                    } else {
                        played = await AudioAdapter.playBlob(blob, track.fileName, requestId, fadeIn);
                    }
                    if (played && requestId === State.playbackRequestId) {
                        if (isOnline) {
                            if (shouldRememberOnlineTrack && window.OnlineRecommendations) OnlineRecommendations.remember(track);
                            if (window.OnlineWorkspace) OnlineWorkspace.recordPlay(track);
                            try { window.WrappedLog?.record(track, true); } catch (_) {}
                            const warmUpcoming=()=> (State.playbackOrder||[]).slice(State.queueIndex+1,State.queueIndex+3).map(id=>Player.getTrackById(id)).filter(item=>item?.source==='machhar-online');
                            if(window.OnlineMusic)OnlineMusic.prefetchStreams(warmUpcoming()).catch(()=>{});
                            const radioOwnsQueue=Boolean(window.OnlineWorkspace?.isRadioActive?.());
                            if (window.OnlineRecommendations && !radioOwnsQueue) {
                                Promise.resolve(OnlineRecommendations.primeQueue(track)).finally(() => {
                                    if (window.OnlineMusic) OnlineMusic.prefetchStreams(warmUpcoming()).catch(()=>{});
                                    if (window.OnlineWorkspace) OnlineWorkspace.saveQueueSnapshot('online');
                                });
                            } else if (radioOwnsQueue && window.OnlineWorkspace) {
                                OnlineWorkspace.saveQueueSnapshot('online');
                            }
                        } else {
                            Stats.recordPlay(track);
                            try { window.WrappedLog?.record(track, false); } catch (_) {}
                            StorageAdapter.recordPlayHistory(track).then(entry => { if (entry) { State.playHistory.unshift(entry); State.playHistoryOffset = (Number(State.playHistoryOffset) || 0) + 1; } }).catch(()=>{});
                        }
                    }
                } catch(e) {
                    if (requestId === State.playbackRequestId) {
                        State.isPlaying = false;
                        UI.setMiniPlayerBuffering?.(false);
                        AudioAdapter.endTransition();
                        try { AudioAdapter.audio.pause(); } catch (_) {}
                        UI.updatePlayPause(); UI.updateProgress(); UI.updateDuration();
                        try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'; } catch (_) {}
                        const message = isOnline
                            ? (e?.name === 'NotAllowedError' ? 'Your browser blocked playback. Tap Play again to allow audio.' : 'Streaming audio could not load from the available sources. Check the connection or choose another track.')
                            : 'Failed to play track.';
                        UI.showToast(message, 'error');
                    }
                    console.warn('Playback start failed:', e);
                }
                if (requestId !== State.playbackRequestId) return;
                AudioAdapter.updateMediaSessionMeta(track);
            },
            togglePlay: () => {
                const current = Player.getCurrentTrack();
                if (!current) {
                    if (State.playbackOrder.length > 0) { State.queueIndex = Math.max(0,State.queueIndex); Player.startCurrentTrack(); }
                    return;
                }
                if (current.source === 'machhar-online' && State.playbackSourceMode !== 'online') { UI.showToast('Switch to streaming playback to resume this track.', 'info'); return; }
                if (State.queueIndex === -1 && State.playbackOrder.length > 0) { State.queueIndex = 0; Player.startCurrentTrack(); }
                else if (AudioAdapter.audio.paused && (AudioAdapter.audio.dataset.mujicTrackId !== current.id || (current.source === 'machhar-online' && AudioAdapter.audio.error))) Player.startCurrentTrack();
                else if (AudioAdapter.audio.paused) AudioAdapter.play();
                else AudioAdapter.pause();
            },
            pause: () => AudioAdapter.pause(),
            next: async (options = {}) => {
                if (State.playbackOrder.length === 0) return;
                const currentTrack = Player.getCurrentTrack();
                const originalQueueIndex = State.queueIndex;
                let skippedEquivalentTracks = 0;
                if (options.ended && State.repeat === 0 && State.playbackSourceMode === 'online' && window.OnlineRecommendations?.wasPlayedOrEquivalent) {
                    const maxSkips = State.playbackOrder.length;
                    while (State.queueIndex + 1 < State.playbackOrder.length && skippedEquivalentTracks < maxSkips) {
                        const candidate = Player.getTrackById(State.playbackOrder[State.queueIndex + 1]);
                        if (!candidate || candidate.source !== 'machhar-online' || !OnlineRecommendations.wasPlayedOrEquivalent(candidate)) break;
                        State.queueIndex++; skippedEquivalentTracks++;
                    }
                    if (skippedEquivalentTracks) {
                        UI.renderQueue();
                        if (window.OnlineWorkspace) OnlineWorkspace.saveQueueSnapshot('online');
                    }
                }
                const isAtQueueEnd = State.queueIndex >= State.playbackOrder.length - 1;
                const shouldAutoplayRadio = !!(options.ended && isAtQueueEnd && State.repeat === 0 &&
                    State.playbackSourceMode === 'online' && currentTrack?.source === 'machhar-online' && window.OnlineWorkspace?.isRadioActive?.());
                const shouldAutoplayRecommend = !!(options.ended && isAtQueueEnd && State.repeat === 0 &&
                    State.playbackSourceMode === 'online' && currentTrack?.source === 'machhar-online' && window.OnlineRecommendations && !shouldAutoplayRadio);
                const ticket = ++State.playbackRequestId;
                const canFade = !!(State.crossfade && !options.skipTransition && !options.ended && !AudioAdapter.audio.paused && AudioAdapter.masterGain);
                if (canFade) await AudioAdapter.fadeMaster(0, 200);
                if (ticket !== State.playbackRequestId) return;
                AudioAdapter.holdForTransition();
                State.transitionFadePending = canFade;
                if (shouldAutoplayRadio) {
                    try {
                        const appended = await OnlineWorkspace.extendRadioQueue(currentTrack);
                        if (ticket !== State.playbackRequestId) return;
                        if (appended && appended.length) {
                            State.queueIndex++;
                            Player.startCurrentTrack();
                            return;
                        }
                        if (window.OnlineRecommendations) {
                            const fallback = await OnlineRecommendations.enqueueNext(currentTrack);
                            if (ticket !== State.playbackRequestId) return;
                            if (fallback) { State.queueIndex++; Player.startCurrentTrack(); return; }
                        }
                    } catch (error) { console.warn('Radio queue extension failed:', error); }
                }
                if (shouldAutoplayRecommend) {
                    try {
                        const appended = await OnlineRecommendations.enqueueNext(currentTrack);
                        if (ticket !== State.playbackRequestId) return;
                        if (appended) {
                            State.queueIndex++;
                            Player.startCurrentTrack();
                            return;
                        }
                    } catch (error) {
                        console.warn('Online recommendation failed:', error);
                    }
                }
                State.queueIndex++;
                if (State.queueIndex >= State.playbackOrder.length) {
                    if (State.repeat === 1) { State.queueIndex = 0; }
                    else { State.queueIndex = skippedEquivalentTracks ? originalQueueIndex : State.playbackOrder.length - 1; State.transitionFadePending=false; AudioAdapter.pause(); AudioAdapter.seek(0); AudioAdapter.settlePaused(); return; }
                }
                Player.startCurrentTrack();
            },
            previous: async () => {
                if (State.playbackOrder.length === 0) return;
                if (State.currentTime > 3) { AudioAdapter.seek(0); return; }
                const ticket = ++State.playbackRequestId;
                const canFade = !!(State.crossfade && !AudioAdapter.audio.paused && AudioAdapter.masterGain);
                if (canFade) await AudioAdapter.fadeMaster(0, 160);
                if (ticket !== State.playbackRequestId) return;
                AudioAdapter.holdForTransition(); State.transitionFadePending = canFade;
                State.queueIndex--;
                if (State.queueIndex < 0) {
                    if (State.repeat === 1) State.queueIndex = State.playbackOrder.length - 1;
                    else State.queueIndex = 0;
                }
                Player.startCurrentTrack();
            },
            handleTrackEnded: () => {
                if (State.repeat === 2) { AudioAdapter.seek(0); AudioAdapter.play(); } 
                else { Player.next({ ended: true }); }
            },
            toggleShuffle: () => {
                if (State.queue.length === 0) return;
                State.shuffle = !State.shuffle;
                const btn = document.getElementById('shuffle-btn'); btn.classList.toggle('active-state', State.shuffle);
                const curId = State.playbackOrder[State.queueIndex];
                if (State.shuffle) { State.playbackOrder = Player._generateShuffle(State.queue, curId); State.queueIndex = 0; } 
                else { State.playbackOrder = [...State.queue]; State.queueIndex = State.playbackOrder.indexOf(curId); }
                StorageAdapter.saveSettings(); UI.renderQueue(); UI.showToast(State.shuffle ? "Shuffle On" : "Shuffle Off", "shuffle");
            },
            toggleRepeat: () => {
                State.repeat = (State.repeat + 1) % 3;
                const btn = document.getElementById('repeat-btn'); btn.classList.toggle('active-state', State.repeat > 0);
                btn.innerHTML = `<span class="material-symbols-rounded">${State.repeat === 2 ? 'repeat_one' : 'repeat'}</span>`;
                StorageAdapter.saveSettings(); const msgs = ['Repeat Off', 'Repeat All', 'Repeat One']; UI.showToast(msgs[State.repeat], "repeat");
            },
            toggleFavorite: (targetId = null) => {
                const id = targetId || State.currentTrackId;
                if (!id) return;
                if (OnlineMusic.isOnlineId(id)) { if (window.OnlineWorkspace) OnlineWorkspace.toggleFavorite(id); else UI.showToast('Unable to save this track right now.', 'info'); return; }
                const idx = State.favorites.indexOf(id); const isF = idx === -1;
                if(isF) State.favorites.push(id); else State.favorites.splice(idx, 1);
                StorageAdapter.saveSettings(); 
                
                if (id === State.currentTrackId) {
                    const favBtn = document.getElementById('fav-btn');
                    favBtn.innerHTML = `<span class="material-symbols-rounded" style="font-variation-settings: 'FILL' ${isF?1:0}; color: ${isF?'var(--accent-color)':'inherit'};">favorite</span>`;
                }
                const ctxFavIcon = document.getElementById('ctx-fav-icon');
                if (targetId && ctxFavIcon) {
                    ctxFavIcon.innerText = isF ? 'favorite' : 'favorite_border'; ctxFavIcon.style.color = isF ? 'var(--accent-color)' : 'inherit';
                    document.getElementById('ctx-fav-text').innerText = isF ? 'Remove Favorite' : 'Favorite';
                }
                UI.updateHighlights(true); UI.showToast(isF ? "Added to favorites" : "Removed from favorites", "favorite");
            },
            addNext: (id) => {
                if (State.preventDuplicateQueue && State.playbackOrder.includes(id)) { UI.showToast('That song is already in the queue', 'info'); UI.closeSheets(); return; }
                const track = Player.getTrackById(id);
                if (!track) return;
                if (State.playbackOrder.length === 0) {
                    if (track.source === 'machhar-online') {
                        const list = window.OnlineWorkspace ? OnlineWorkspace.getPlaybackContext(null,id) : (State.searchResults || []).filter(item => item.source === 'machhar-online');
                        const context = OnlineRecommendations.filterPlaybackContext(list.length ? list : [track], id);
                        return Player.playContext(context, 0);
                    }
                    return Player.playContext(State.library, State.library.findIndex(t=>t.id===id));
                }
                State.playbackOrder.splice(State.queueIndex + 1, 0, id);
                if (!State.queue.includes(id)) State.queue.push(id);
                UI.renderQueue(); if(track.source==='machhar-online' && window.OnlineWorkspace) OnlineWorkspace.saveQueueSnapshot('online'); UI.showToast("Playing next", "playlist_play"); UI.closeSheets();
            },
            addQueue: (id) => {
                if (State.preventDuplicateQueue && State.playbackOrder.includes(id)) { UI.showToast('That song is already in the queue', 'info'); UI.closeSheets(); return; }
                const track = Player.getTrackById(id);
                if (!track) return;
                if (State.playbackOrder.length === 0) {
                    if (track.source === 'machhar-online') {
                        const list = window.OnlineWorkspace ? OnlineWorkspace.getPlaybackContext(null,id) : (State.searchResults || []).filter(item => item.source === 'machhar-online');
                        const context = OnlineRecommendations.filterPlaybackContext(list.length ? list : [track], id);
                        return Player.playContext(context, 0);
                    }
                    return Player.playContext(State.library, State.library.findIndex(t=>t.id===id));
                }
                State.playbackOrder.push(id);
                if (!State.queue.includes(id)) State.queue.push(id);
                UI.renderQueue(); if(track.source==='machhar-online' && window.OnlineWorkspace) OnlineWorkspace.saveQueueSnapshot('online'); UI.showToast("Added to queue", "queue_music"); UI.closeSheets();
            },
            clearQueue: () => {
                if (State.queueIndex < 0) return;
                const curId = State.playbackOrder[State.queueIndex];
                State.playbackOrder = [curId]; State.queue = [curId]; State.queueIndex = 0;
                UI.renderQueue(); if(window.OnlineWorkspace && State.playbackSourceMode==='online') OnlineWorkspace.saveQueueSnapshot('online'); UI.showToast("Queue cleared", "clear_all");
            },
            removeFromQueue: (index) => {
                if (index < 0 || index >= State.playbackOrder.length || index === State.queueIndex) return;
                const id = State.playbackOrder[index]; State.playbackOrder.splice(index, 1);
                const qIdx = State.queue.indexOf(id); if(qIdx > -1) State.queue.splice(qIdx, 1);
                if (index < State.queueIndex) State.queueIndex--;
                UI.renderQueue(); if(window.OnlineWorkspace && State.playbackSourceMode==='online') OnlineWorkspace.saveQueueSnapshot('online');
            },
            playQueueIndex: (index) => {
                if (index >= 0 && index < State.playbackOrder.length) { State.queueIndex = index; Player.startCurrentTrack(); }
            },
            moveQueue: (index, direction) => {
                const from = Number(index); const to = direction === 'up' ? from - 1 : from + 1;
                if (from < 0 || to < 0 || from >= State.playbackOrder.length || to >= State.playbackOrder.length) return;
                const item = State.playbackOrder.splice(from, 1)[0]; State.playbackOrder.splice(to, 0, item);
                if (State.queueIndex === from) State.queueIndex = to;
                else if (State.queueIndex > from && State.queueIndex <= to) State.queueIndex--;
                else if (State.queueIndex < from && State.queueIndex >= to) State.queueIndex++;
                if (!State.shuffle) State.queue = [...State.playbackOrder];
                StorageAdapter.saveSettings(); UI.renderQueue(); if(window.OnlineWorkspace && State.playbackSourceMode==='online') OnlineWorkspace.saveQueueSnapshot('online');
            },
            setSleepTimer: (val) => {
                clearInterval(State.sleepTimer.intervalId); State.sleepTimer.intervalId = null;
                if (val === 'off') { 
                    State.sleepTimer = { active: false, label: 'Off', endOfSong: false, endTime: null, intervalId: null }; 
                    document.getElementById('st-active-display').style.display = 'none';
                } else if (val === 'end') { 
                    State.sleepTimer = { active: true, endOfSong: true, label: 'End of song', endTime: null, intervalId: null }; 
                    document.getElementById('st-active-display').style.display = 'block';
                    document.getElementById('st-active-display').innerText = "Timer: End of song";
                    UI.showToast("Timer set for end of song", "bedtime"); 
                } else {
                    State.sleepTimer = { active: true, endOfSong: false, endTime: Date.now() + parseInt(val) * 60000, label: val + ' min', intervalId: null };
                    document.getElementById('st-active-display').style.display = 'block'; UI.updateSleepTimerDisplay();
                    UI.showToast(`Timer set for ${val} minutes`, "bedtime");
                    State.sleepTimer.intervalId = setInterval(() => {
                        if (!State.sleepTimer.active) return clearInterval(State.sleepTimer.intervalId);
                        const rem = State.sleepTimer.endTime - Date.now();
                        if (rem <= 0) {
                            clearInterval(State.sleepTimer.intervalId);
                            State.sleepTimer = { active: false, endTime: null, endOfSong: false, label: 'Off', intervalId: null };
                            Player.pause(); document.getElementById('st-status-label').innerText = 'Off';
                            document.getElementById('st-active-display').style.display = 'none';
                            UI.showToast("Sleep timer ended playback", "bedtime");
                        } else { UI.updateSleepTimerDisplay(); }
                    }, 1000);
                }
                document.getElementById('st-status-label').innerText = State.sleepTimer.label; UI.closeSheets();
            }
        };

        // Now-playing integrity: tracks in-flight starts and re-aligns state, queue and player UI to the audio that is really playing.
        (() => {
            const startTrack = Player.startCurrentTrack;
            Player.startCurrentTrack = async (...args) => {
                State.startsInFlight = (State.startsInFlight || 0) + 1;
                try { return await startTrack(...args); }
                finally {
                    State.startsInFlight = Math.max(0, (State.startsInFlight || 1) - 1);
                    if (!State.startsInFlight) {
                        try { Player.syncNowPlaying?.(); } catch (_) {}
                        try { UI.syncNowPlayingIndicators?.(); } catch (_) {}
                    }
                }
            };
            Player.syncNowPlaying = () => {
                if ((State.startsInFlight || 0) > 0 || !Array.isArray(State.playbackOrder) || !State.playbackOrder.length) return false;
                let changed = false;
                const audio = AudioAdapter.audio;
                const loadedId = audio?.dataset?.mujicTrackId;
                // The loaded, audibly playing track is the source of truth when state has drifted away from it.
                if (loadedId && !audio.paused && String(loadedId) !== String(State.currentTrackId)) {
                    const idx = State.playbackOrder.findIndex(id => String(id) === String(loadedId));
                    if (idx > -1) { State.queueIndex = idx; State.currentTrackId = State.playbackOrder[idx]; changed = true; }
                }
                const current = Player.getCurrentTrack();
                UI.syncNowPlayingIndicators?.();
                // A queue index that differs from currentTrackId is a legitimate transition (e.g. skipping to the next track); leave it alone.
                if (!current || String(current.id) !== String(State.currentTrackId)) return changed;
                const shown = String(document.getElementById('mini-title')?.textContent || '').trim();
                if (changed || shown !== String(current.title || '').trim()) {
                    UI.updatePlayerMeta(current).catch(() => {});
                    UI.updateHighlights(false);
                    changed = true;
                }
                return changed;
            };
        })();
