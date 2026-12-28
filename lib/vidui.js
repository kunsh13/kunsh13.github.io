const HIDE_DELAY_MS = 3000;
const LIVE_EDGE_THRESHOLD_SEC = 15;
const SEEK_STEP_SEC = 10;
const VOLUME_STEP = 0.1;

const ICONS = {
    play: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><polygon points="6,4 20,12 6,20"></polygon></svg>',
    pause: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>',
    volumeOn: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>',
    volumeMuted: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>',
    pip: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="14" rx="2"></rect><rect x="12" y="10" width="8" height="6" rx="1" fill="currentColor"></rect></svg>',
    fullscreenEnter: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>',
    fullscreenExit: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"></polyline><polyline points="20 10 14 10 14 4"></polyline><line x1="14" y1="10" x2="21" y2="3"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>',
};

/**
 * Initialize custom video player UI controls inside <main> without Video.js.
 */
export async function vidUiFn() {
    const mainElem = document.querySelector('main');
    const videoContainer = document.getElementById('myvideo');
    if (!mainElem || !videoContainer) {
        requestAnimationFrame(vidUiFn);
        return;
    }

    const ui = ensureControlBar(mainElem);
    const syncBarHeight = () => {
        mainElem.style.setProperty('--vidui-bar-height', `${ui.bar.offsetHeight}px`);
    };
    syncBarHeight();
    if (typeof ResizeObserver === 'function') {
        new ResizeObserver(syncBarHeight).observe(ui.bar);
    }
    const state = {
        hideTimer: null,
        hasUserVolume: false,
        volume: 1,
        muted: false,
        qualityMenuOpen: false,
    };

    const getVideo = () => document.getElementById('vidZ');

    const scheduleHide = () => {
        clearTimeout(state.hideTimer);
        ui.bar.classList.remove('vidui-hidden');
        const video = getVideo();
        if (video && !video.paused && !ui.bar.matches(':hover') && !state.qualityMenuOpen) {
            state.hideTimer = setTimeout(() => {
                ui.bar.classList.add('vidui-hidden');
            }, HIDE_DELAY_MS);
        }
    };

    wireBarActions(mainElem, ui, getVideo, state, scheduleHide);

    const existingVideo = getVideo();
    if (existingVideo) {
        bindVideoElement(existingVideo, ui, state, scheduleHide);
    }

    const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
                if (node.nodeName === 'VIDEO' || node.id === 'vidZ') {
                    bindVideoElement(node, ui, state, scheduleHide);
                }
            }
            for (const node of mutation.removedNodes) {
                if (node.nodeName === 'VIDEO' || node.id === 'vidZ') {
                    if (document.pictureInPictureElement === node) {
                        document.exitPictureInPicture().catch(() => {});
                    }
                    setQualityMenuOpen(ui, state, false);
                    resetQualityUi(ui);
                    syncPipButton(ui.pipBtn, false);
                    syncPlayButton(ui.playBtn, true);
                    ui.liveBtn.classList.add('vidui-control-hidden');
                    ui.timeDisplay.textContent = '0:00';
                    ui.seekBar.value = '0';
                }
            }
        }
    });

    observer.observe(videoContainer, { childList: true });
}

function ensureControlBar(mainElem) {
    let bar = document.getElementById('viduiBar');
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'viduiBar';
        bar.className = 'vidui-bar';
        bar.innerHTML =
            '<button type="button" id="playbuttZ" class="vidui-btn" title="Play / Pause" aria-label="Play or Pause">' + ICONS.play + '</button>' +
            '<button type="button" id="livebuttZ" class="vidui-btn vidui-live-btn vidui-at-live-edge" title="Seek to live, currently playing live" aria-label="Seek to live" aria-disabled="true"><span class="vidui-live-dot" aria-hidden="true"></span>LIVE</button>' +
            '<span id="timeDisplayZ" class="vidui-time">0:00</span>' +
            '<input type="range" id="seekBarZ" class="vidui-seek" min="0" max="100" step="0.1" value="0" aria-label="Seek">' +
            '<div class="vidui-quality-wrap">' +
                '<button type="button" id="qualitybuttZ" class="vidui-btn vidui-quality-btn" title="Video Quality" aria-label="Video Quality" aria-haspopup="true" aria-expanded="false">Auto</button>' +
                '<ul id="qualityMenuZ" class="vidui-quality-menu" role="menu" aria-label="Video Quality Options"></ul>' +
            '</div>' +
            '<div class="vidui-volume-group">' +
                '<button type="button" id="mutebuttZ" class="vidui-btn" title="Mute / Unmute" aria-label="Toggle Mute">' + ICONS.volumeOn + '</button>' +
                '<input type="range" id="volumeBarZ" class="vidui-volume" min="0" max="1" step="0.05" value="1" aria-label="Volume">' +
            '</div>' +
            '<button type="button" id="pipbuttZ" class="vidui-btn" title="Picture-in-Picture" aria-label="Toggle Picture-in-Picture" aria-pressed="false">' + ICONS.pip + '</button>' +
            '<button type="button" id="fullscreenbuttZ" class="vidui-btn" title="Fullscreen" aria-label="Toggle Fullscreen">' + ICONS.fullscreenEnter + '</button>';
        mainElem.appendChild(bar);
    }

    return {
        bar,
        playBtn: bar.querySelector('#playbuttZ'),
        liveBtn: bar.querySelector('#livebuttZ'),
        timeDisplay: bar.querySelector('#timeDisplayZ'),
        seekBar: bar.querySelector('#seekBarZ'),
        qualityWrap: bar.querySelector('.vidui-quality-wrap'),
        qualityBtn: bar.querySelector('#qualitybuttZ'),
        qualityMenu: bar.querySelector('#qualityMenuZ'),
        muteBtn: bar.querySelector('#mutebuttZ'),
        volumeBar: bar.querySelector('#volumeBarZ'),
        pipBtn: bar.querySelector('#pipbuttZ'),
        fullscreenBtn: bar.querySelector('#fullscreenbuttZ'),
    };
}

function wireBarActions(mainElem, ui, getVideo, state, scheduleHide) {
    if (ui.bar.dataset.wired === 'true') {
        return;
    }
    ui.bar.dataset.wired = 'true';

    mainElem.addEventListener('mousemove', scheduleHide);
    mainElem.addEventListener('touchstart', scheduleHide, { passive: true });
    ui.bar.addEventListener('mouseenter', () => clearTimeout(state.hideTimer));
    ui.bar.addEventListener('mouseleave', scheduleHide);

    ui.playBtn.addEventListener('click', () => {
        const video = getVideo();
        if (!video) return;
        togglePlay(video);
        scheduleHide();
    });

    ui.liveBtn.addEventListener('click', () => {
        const video = getVideo();
        if (!video) return;
        seekToLiveEdge(video);
        syncTimeUi(ui, video);
        scheduleHide();
    });

    ui.seekBar.addEventListener('input', () => {
        const video = getVideo();
        if (!video) return;
        const pct = Number(ui.seekBar.value) / 100;
        if (isLiveStream(video)) {
            if (video.seekable && video.seekable.length > 0) {
                const start = video.seekable.start(0);
                const end = video.seekable.end(video.seekable.length - 1);
                if (end > start) {
                    video.currentTime = start + pct * (end - start);
                }
            }
        } else if (Number.isFinite(video.duration) && video.duration > 0) {
            video.currentTime = pct * video.duration;
        }
        syncTimeUi(ui, video);
        scheduleHide();
    });

    ui.muteBtn.addEventListener('click', () => {
        const video = getVideo();
        if (!video) return;
        toggleMute(video, state);
        scheduleHide();
    });

    const volumeGroup = ui.muteBtn.parentElement;
    if (volumeGroup) {
        volumeGroup.addEventListener('wheel', (event) => {
            const video = getVideo();
            if (!video || event.deltaY === 0) return;
            event.preventDefault();
            const delta = event.deltaY < 0 ? VOLUME_STEP : -VOLUME_STEP;
            adjustVolume(video, state, delta);
            scheduleHide();
        }, { passive: false });
    }

    ui.volumeBar.addEventListener('input', () => {
        const video = getVideo();
        if (!video) return;
        const nextVol = Number(ui.volumeBar.value);
        video.volume = nextVol;
        video.muted = nextVol === 0;
        state.hasUserVolume = true;
        state.volume = nextVol;
        state.muted = video.muted;
        scheduleHide();
    });

    ui.qualityBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        setQualityMenuOpen(ui, state, !state.qualityMenuOpen);
        scheduleHide();
    });

    ui.qualityMenu.addEventListener('click', (event) => {
        const item = event.target.closest('li[data-level]');
        if (!item) return;
        const video = getVideo();
        const hls = video && video._hlsInstance;
        if (hls) {
            const levelIndex = Number(item.dataset.level);
            hls.currentLevel = Number.isFinite(levelIndex) ? levelIndex : -1;
            renderQualityUi(ui, hls);
        }
        setQualityMenuOpen(ui, state, false);
        scheduleHide();
    });

    document.addEventListener('click', (event) => {
        if (state.qualityMenuOpen && !ui.qualityWrap.contains(event.target)) {
            setQualityMenuOpen(ui, state, false);
            scheduleHide();
        }
    });

    ui.pipBtn.addEventListener('click', async () => {
        const video = getVideo();
        if (!video) return;
        await togglePip(video, ui.pipBtn);
        scheduleHide();
    });

    ui.fullscreenBtn.addEventListener('click', async () => {
        await toggleFullscreen(mainElem, getVideo());
        scheduleHide();
    });

    const onFullscreenChange = () => {
        const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
        ui.fullscreenBtn.innerHTML = isFs ? ICONS.fullscreenExit : ICONS.fullscreenEnter;
        ui.fullscreenBtn.title = isFs ? 'Exit Fullscreen' : 'Fullscreen';
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    wireKeyboardShortcuts(mainElem, ui, getVideo, state, scheduleHide);
}

function isEditableTarget(target) {
    if (!target || !(target instanceof HTMLElement)) {
        return false;
    }
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function wireKeyboardShortcuts(mainElem, ui, getVideo, state, scheduleHide) {
    document.addEventListener('keydown', async (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey || isEditableTarget(event.target)) {
            return;
        }

        const video = getVideo();
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

        switch (key) {
            case 'i':
                if (!video) return;
                event.preventDefault();
                await togglePip(video, ui.pipBtn);
                scheduleHide();
                break;
            case 'ArrowUp':
                if (!video) return;
                event.preventDefault();
                adjustVolume(video, state, VOLUME_STEP);
                scheduleHide();
                break;
            case 'ArrowDown':
                if (!video) return;
                event.preventDefault();
                adjustVolume(video, state, -VOLUME_STEP);
                scheduleHide();
                break;
            case 'ArrowLeft':
                if (!video) return;
                event.preventDefault();
                seekBy(video, -SEEK_STEP_SEC);
                syncTimeUi(ui, video);
                scheduleHide();
                break;
            case 'ArrowRight':
                if (!video) return;
                event.preventDefault();
                seekBy(video, SEEK_STEP_SEC);
                syncTimeUi(ui, video);
                scheduleHide();
                break;
            case 'm':
                if (!video) return;
                event.preventDefault();
                toggleMute(video, state);
                scheduleHide();
                break;
            case 'f':
                if (!video) return;
                event.preventDefault();
                await toggleFullscreen(mainElem, video);
                scheduleHide();
                break;
            case 't':
                event.preventDefault();
                toggleTheaterMode();
                scheduleHide();
                break;
            case 'Escape': {
                const section = document.querySelector('section');
                if (section && section.classList.contains('vidui-theater') && !document.fullscreenElement) {
                    section.classList.remove('vidui-theater');
                }
                break;
            }
        }
    });
}

function toggleMute(video, state) {
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) {
        video.volume = 0.5;
    }
    state.hasUserVolume = true;
    state.muted = video.muted;
    state.volume = video.volume;
}

function adjustVolume(video, state, delta) {
    const baseVolume = video.muted ? 0 : video.volume;
    const nextVolume = Math.min(1, Math.max(0, Math.round((baseVolume + delta) * 100) / 100));
    video.volume = nextVolume;
    video.muted = nextVolume === 0;
    state.hasUserVolume = true;
    state.volume = nextVolume;
    state.muted = video.muted;
}

function seekBy(video, deltaSec) {
    if (isLiveStream(video)) {
        if (video.seekable && video.seekable.length > 0) {
            const start = video.seekable.start(0);
            const end = video.seekable.end(video.seekable.length - 1);
            video.currentTime = Math.min(end, Math.max(start, video.currentTime + deltaSec));
        }
        return;
    }
    if (Number.isFinite(video.duration) && video.duration > 0) {
        video.currentTime = Math.min(video.duration, Math.max(0, video.currentTime + deltaSec));
    }
}

function toggleTheaterMode() {
    const section = document.querySelector('section');
    if (section) {
        section.classList.toggle('vidui-theater');
    }
}

function bindVideoElement(video, ui, state, scheduleHide) {
    // Disable native browser Shadow DOM controls so our custom bar is the player UI
    video.controls = false;
    video.removeAttribute('controls');
    video.disablePictureInPicture = false;
    video.removeAttribute('disablepictureinpicture');
    video.removeAttribute('controlslist');

    if (state.hasUserVolume) {
        video.volume = state.volume;
        video.muted = state.muted;
    }

    if (video._hlsInstance) {
        bindHlsEvents(video, video._hlsInstance, ui);
    }

    if (video.dataset.viduiBound === 'true') {
        return;
    }
    video.dataset.viduiBound = 'true';

    syncPlayButton(ui.playBtn, video.paused);
    syncVolumeUi(ui, video);
    syncTimeUi(ui, video);
    syncPipButton(ui.pipBtn, document.pictureInPictureElement === video);

    video.addEventListener('vidui:hlsready', (event) => {
        if (event.detail && event.detail.hls) {
            bindHlsEvents(video, event.detail.hls, ui);
        }
    });

    video.addEventListener('click', () => {
        togglePlay(video);
        scheduleHide();
    });
    video.addEventListener('dblclick', () => {
        const mainElem = document.querySelector('main');
        if (mainElem) toggleFullscreen(mainElem, video);
    });

    video.addEventListener('play', () => {
        syncPlayButton(ui.playBtn, false);
        syncTimeUi(ui, video);
        scheduleHide();
    });
    video.addEventListener('pause', () => {
        syncPlayButton(ui.playBtn, true);
        syncTimeUi(ui, video);
        clearTimeout(state.hideTimer);
        ui.bar.classList.remove('vidui-hidden');
    });
    video.addEventListener('ended', () => syncPlayButton(ui.playBtn, true));
    video.addEventListener('volumechange', () => syncVolumeUi(ui, video));
    video.addEventListener('loadedmetadata', () => syncTimeUi(ui, video));
    video.addEventListener('durationchange', () => syncTimeUi(ui, video));
    video.addEventListener('timeupdate', () => syncTimeUi(ui, video));

    video.addEventListener('enterpictureinpicture', () => syncPipButton(ui.pipBtn, true));
    video.addEventListener('leavepictureinpicture', () => syncPipButton(ui.pipBtn, false));
    video.addEventListener('webkitpresentationmodechanged', () => {
        syncPipButton(ui.pipBtn, video.webkitPresentationMode === 'picture-in-picture');
    });
}

function bindHlsEvents(video, hls, ui) {
    if (!hls || hls._viduiBound) {
        return;
    }
    hls._viduiBound = true;

    const refreshQuality = () => renderQualityUi(ui, hls);
    const onLevelLoaded = (_event, data) => {
        if (data && data.details) {
            video._viduiIsLive = Boolean(data.details.live);
            syncTimeUi(ui, video);
        }
    };

    if (typeof Hls !== 'undefined' && Hls.Events) {
        hls.on(Hls.Events.MANIFEST_PARSED, refreshQuality);
        hls.on(Hls.Events.LEVEL_SWITCHED, refreshQuality);
        hls.on(Hls.Events.LEVEL_LOADED, onLevelLoaded);
    }
    refreshQuality();
}

function isLiveStream(video) {
    if (typeof video._viduiIsLive === 'boolean') {
        return video._viduiIsLive;
    }
    return !Number.isFinite(video.duration) || video.duration <= 0;
}

function getLiveEdgeTime(video) {
    const hls = video._hlsInstance;
    if (hls && Number.isFinite(hls.liveSyncPosition)) {
        return hls.liveSyncPosition;
    }
    if (video.seekable && video.seekable.length > 0) {
        return video.seekable.end(video.seekable.length - 1);
    }
    return null;
}

function seekToLiveEdge(video) {
    const liveEdge = getLiveEdgeTime(video);
    if (liveEdge !== null && Number.isFinite(liveEdge)) {
        video.currentTime = liveEdge;
    }
    if (video.paused) {
        video.play().catch(() => {});
    }
}

function formatQualityOption(level) {
    if (level.height) {
        const isHd = level.height >= 720;
        return {
            text: `${level.height}p`,
            isHd,
            sortKey: level.height * 1000000 + (level.bitrate || 0),
        };
    }
    const kbps = level.bitrate ? `${Math.round(level.bitrate / 1000)}k` : 'SD';
    return {
        text: kbps,
        isHd: false,
        sortKey: level.bitrate || 0,
    };
}

function renderQualityUi(ui, hls) {
    const levels = Array.isArray(hls.levels) ? hls.levels : [];
    const isAuto = hls.currentLevel === -1 || hls.autoLevelEnabled;
    const activeLevelIndex = hls.currentLevel >= 0 ? hls.currentLevel : hls.loadLevel;
    const activeLevel = activeLevelIndex >= 0 ? levels[activeLevelIndex] : null;

    if (isAuto) {
        if (activeLevel) {
            const info = formatQualityOption(activeLevel);
            ui.qualityBtn.innerHTML = info.isHd ? `Auto (${info.text})<sup>HD</sup>` : `Auto (${info.text})`;
        } else {
            ui.qualityBtn.textContent = 'Auto';
        }
    } else if (activeLevel) {
        const info = formatQualityOption(activeLevel);
        ui.qualityBtn.innerHTML = info.isHd ? `${info.text}<sup>HD</sup>` : info.text;
    } else {
        ui.qualityBtn.textContent = 'Auto';
    }
    ui.qualityBtn.classList.toggle('vidui-active', !isAuto);

    const sortedLevels = levels
        .map((level, index) => ({ index, ...formatQualityOption(level) }))
        .sort((a, b) => b.sortKey - a.sortKey);

    ui.qualityMenu.innerHTML = '';

    const autoItem = document.createElement('li');
    autoItem.setAttribute('role', 'menuitemradio');
    autoItem.setAttribute('aria-checked', String(isAuto));
    autoItem.dataset.level = '-1';
    autoItem.textContent = 'Auto';
    if (isAuto) {
        autoItem.classList.add('vidui-selected');
    }
    ui.qualityMenu.appendChild(autoItem);

    for (const item of sortedLevels) {
        const li = document.createElement('li');
        li.setAttribute('role', 'menuitemradio');
        const selected = !isAuto && hls.currentLevel === item.index;
        li.setAttribute('aria-checked', String(selected));
        li.dataset.level = String(item.index);
        li.innerHTML = item.isHd ? `${item.text}<sup>HD</sup>` : item.text;
        if (selected) {
            li.classList.add('vidui-selected');
        }
        ui.qualityMenu.appendChild(li);
    }
}

function resetQualityUi(ui) {
    ui.qualityBtn.textContent = 'Auto';
    ui.qualityBtn.classList.remove('vidui-active');
    ui.qualityMenu.innerHTML = '<li role="menuitemradio" aria-checked="true" data-level="-1" class="vidui-selected">Auto</li>';
}

function setQualityMenuOpen(ui, state, isOpen) {
    state.qualityMenuOpen = isOpen;
    ui.qualityMenu.classList.toggle('vidui-open', isOpen);
    ui.qualityBtn.setAttribute('aria-expanded', String(isOpen));
}

function togglePlay(video) {
    if (video.paused) {
        video.play().catch(() => {});
    } else {
        video.pause();
    }
}

async function togglePip(video, pipBtn) {
    try {
        if (document.pictureInPictureElement) {
            await document.exitPictureInPicture();
            syncPipButton(pipBtn, false);
            return;
        }
        if (document.pictureInPictureEnabled && typeof video.requestPictureInPicture === 'function') {
            await video.requestPictureInPicture();
            syncPipButton(pipBtn, true);
            return;
        }
        if (
            typeof video.webkitSupportsPresentationMode === 'function' &&
            video.webkitSupportsPresentationMode('picture-in-picture')
        ) {
            const nextMode =
                video.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture';
            video.webkitSetPresentationMode(nextMode);
            syncPipButton(pipBtn, nextMode === 'picture-in-picture');
            return;
        }
        console.warn('Picture-in-Picture is not supported in this browser.');
    } catch (err) {
        console.error('Failed to toggle Picture-in-Picture:', err);
    }
}

async function toggleFullscreen(mainElem, video) {
    try {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
            if (document.exitFullscreen) {
                await document.exitFullscreen();
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            }
            return;
        }
        if (mainElem.requestFullscreen) {
            await mainElem.requestFullscreen();
        } else if (mainElem.webkitRequestFullscreen) {
            mainElem.webkitRequestFullscreen();
        } else if (video && typeof video.webkitEnterFullscreen === 'function') {
            video.webkitEnterFullscreen();
        }
    } catch (err) {
        console.error('Failed to toggle Fullscreen:', err);
    }
}

function syncPlayButton(playBtn, isPaused) {
    playBtn.innerHTML = isPaused ? ICONS.play : ICONS.pause;
    playBtn.title = isPaused ? 'Play' : 'Pause';
}

function syncVolumeUi(ui, video) {
    const isMuted = video.muted || video.volume === 0;
    ui.muteBtn.innerHTML = isMuted ? ICONS.volumeMuted : ICONS.volumeOn;
    ui.muteBtn.title = isMuted ? 'Unmute' : 'Mute';
    ui.volumeBar.value = String(video.muted ? 0 : video.volume);
}

function syncPipButton(pipBtn, isActive) {
    pipBtn.classList.toggle('vidui-active', isActive);
    pipBtn.setAttribute('aria-pressed', String(isActive));
    pipBtn.title = isActive ? 'Exit Picture-in-Picture' : 'Picture-in-Picture';
}

function syncTimeUi(ui, video) {
    if (isLiveStream(video)) {
        ui.liveBtn.classList.remove('vidui-control-hidden');
        const liveEdge = getLiveEdgeTime(video);
        const behindSec = liveEdge !== null ? Math.max(0, liveEdge - video.currentTime) : 0;
        const atLiveEdge = !video.paused && behindSec <= LIVE_EDGE_THRESHOLD_SEC;

        ui.liveBtn.classList.toggle('vidui-at-live-edge', atLiveEdge);
        ui.liveBtn.setAttribute('aria-disabled', String(atLiveEdge));
        ui.liveBtn.title = atLiveEdge
            ? 'Seek to live, currently playing live'
            : 'Seek to live, currently behind live';

        if (video.seekable && video.seekable.length > 0) {
            const start = video.seekable.start(0);
            const end = video.seekable.end(video.seekable.length - 1);
            if (end - start > 1) {
                ui.seekBar.disabled = false;
                ui.seekBar.value = String(Math.min(100, Math.max(0, ((video.currentTime - start) / (end - start)) * 100)));
            } else {
                ui.seekBar.disabled = true;
                ui.seekBar.value = '100';
            }
        } else {
            ui.seekBar.disabled = true;
            ui.seekBar.value = '100';
        }

        ui.timeDisplay.textContent = atLiveEdge ? '' : `-${formatTime(behindSec)}`;
        return;
    }

    ui.liveBtn.classList.add('vidui-control-hidden');
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) {
        ui.timeDisplay.textContent = '0:00';
        ui.seekBar.disabled = true;
        ui.seekBar.value = '0';
        return;
    }

    ui.seekBar.disabled = false;
    ui.timeDisplay.textContent = `${formatTime(video.currentTime)} / ${formatTime(duration)}`;
    ui.seekBar.value = String((video.currentTime / duration) * 100);
}

function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) {
        return '0:00';
    }
    const total = Math.floor(seconds);
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    const paddedSecs = String(secs).padStart(2, '0');
    if (hrs > 0) {
        return `${hrs}:${String(mins).padStart(2, '0')}:${paddedSecs}`;
    }
    return `${mins}:${paddedSecs}`;
}

// Initialize
vidUiFn();
