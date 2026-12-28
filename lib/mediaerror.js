


// https://www.5centscdn.net/blog/hls-manifest-errors-m3u8-not-loading/#why-does-my-manifest-return-200-but-the-stream-still-wont-play

const MAX_CONCURRENT_CHECKS = 6;
const CHECK_TIMEOUT_MS = 8000;

const pendingQueue = [];
let activeChecks = 0;
const channelErrors = new Map();
let errorSeq = 0;

/**
 * Validate whether a channel stream URL (HLS .m3u8 or media file) is reachable and valid.
 * Marks invalid channels in #menu with the .invalid class and error metadata.
 * @param {number|string} chknumb
 * @param {string} name
 * @param {string} url
 */
export function checkURLFn(chknumb, name, url) {
    return new Promise((resolve) => {
        pendingQueue.push({ chknumb, name, url, resolve });
        drainQueue();
    });
}

function drainQueue() {
    while (activeChecks < MAX_CONCURRENT_CHECKS && pendingQueue.length > 0) {
        const task = pendingQueue.shift();
        activeChecks += 1;
        validateStream(task.chknumb, task.name, task.url)
            .finally(() => {
                activeChecks -= 1;
                task.resolve();
                drainQueue();
            });
    }
}

async function validateStream(chknumb, name, url) {
    if (!url || typeof url !== 'string') {
        markChannelInvalid(chknumb, '', 'INVALID_URL', 'Missing stream URL');
        return;
    }

    const isM3u8 = url.toLowerCase().includes('.m3u8');
    if (isM3u8 && !isHlsPlaybackSupported()) {
        markChannelInvalid(chknumb, '', 'HLS_UNSUPPORTED', 'HLS is not supported in this browser.');
        return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

    try {
        if (isM3u8) {
            const response = await fetch(url, {
                method: 'GET',
                signal: controller.signal,
            });

            if (!response.ok) {
                markChannelInvalid(
                    chknumb,
                    response.status,
                    'HTTP_ERROR',
                    `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`
                );
                return;
            }

            const playlistText = await readHeaderText(response);
            if (!playlistText.includes('#EXTM3U')) {
                markChannelInvalid(chknumb, response.status, 'INVALID_M3U8', 'Response is not a valid #EXTM3U playlist');
                return;
            }

            markChannelValid(chknumb);
            return;
        }

        // Non-HLS media (e.g., MP3 audio): prefer HEAD to avoid downloading full media
        let response = await fetch(url, {
            method: 'HEAD',
            signal: controller.signal,
        });

        if (response.status === 405) {
            response = await fetch(url, {
                method: 'GET',
                signal: controller.signal,
            });
            if (response.body && typeof response.body.cancel === 'function') {
                response.body.cancel().catch(() => {});
            }
        }

        if (!response.ok) {
            markChannelInvalid(
                chknumb,
                response.status,
                'HTTP_ERROR',
                `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`
            );
            return;
        }

        markChannelValid(chknumb);
    } catch (error) {
        const isTimeout = error && error.name === 'AbortError';
        const rawMessage = (error && error.message) || '';
        const isCorsOrFetch = !isTimeout && (rawMessage.includes('CORS') || rawMessage === 'Failed to fetch');
        const errorType = isTimeout ? 'TIMEOUT' : (isCorsOrFetch ? 'CORS_ERROR' : 'NETWORK_ERROR');
        const message = isTimeout
            ? `Request timed out after ${CHECK_TIMEOUT_MS / 1000}s`
            : isCorsOrFetch
                ? 'Stream blocked or unreachable'
                : rawMessage || 'Failed to fetch stream';

        console.warn(`${name}: Stream check failed (${message})`);
        markChannelInvalid(chknumb, '', errorType, message);
    } finally {
        clearTimeout(timeoutId);
    }
}

async function readHeaderText(response) {
    if (!response.body || typeof response.body.getReader !== 'function') {
        return response.text();
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = '';

    try {
        while (text.length < 1024) {
            const { value, done } = await reader.read();
            if (done) break;
            text += decoder.decode(value, { stream: true });
            if (text.includes('#EXTM3U')) {
                break;
            }
        }
        text += decoder.decode();
    } finally {
        reader.cancel().catch(() => {});
    }

    return text;
}

function findMenuItem(chknumb) {
    const target = String(chknumb);
    const listItems = document.querySelectorAll('#menu li');
    for (let i = 0; i < listItems.length; i += 1) {
        if (listItems[i].getAttribute('data-number') === target) {
            return listItems[i];
        }
    }
    return null;
}

function markChannelValid(chknumb) {
    channelErrors.delete(String(chknumb));
    const item = findMenuItem(chknumb);
    if (!item) return;

    item.classList.remove('invalid', 'error-cors', 'error-broken');
    item.removeAttribute('data-ernum');
    item.removeAttribute('data-ertype');
    item.removeAttribute('data-ererr');

    if (item.classList.contains('active')) {
        const errorDisplay = document.getElementById('errordisplay');
        if (errorDisplay) {
            errorDisplay.classList.remove('erdisplay', 'error-cors', 'error-broken');
            errorDisplay.innerHTML = '';
        }
    }
}

function isHlsPlaybackSupported() {
    if (typeof Hls !== 'undefined' && Hls.isSupported()) {
        return true;
    }
    const probe = document.createElement('video');
    return Boolean(
        probe.canPlayType('application/vnd.apple.mpegurl') ||
        probe.canPlayType('application/x-mpegURL')
    );
}

/**
 * Attach fatal HLS.js playback error handling for the active channel.
 * @param {object} hls
 * @param {number|string} chknumb
 */
export function attachHlsErrorHandler(hls, chknumb) {
    if (!hls || typeof Hls === 'undefined' || !Hls.Events) {
        return;
    }

    hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data || !data.fatal) {
            return;
        }

        const httpCode = data.response && data.response.code ? data.response.code : '';
        const detail = data.details || 'unknown';
        const formattedDetail = formatHlsDetail(detail);

        switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
                console.error('Network error:', detail);
                markChannelInvalid(chknumb, httpCode, 'NETWORK_ERROR', formattedDetail, 'player', detail);
                break;
            case Hls.ErrorTypes.MEDIA_ERROR:
                console.error('Media error:', detail);
                markChannelInvalid(chknumb, httpCode, 'MEDIA_ERROR', formattedDetail, 'player', detail);
                break;
            default:
                console.error('Unknown error:', detail);
                markChannelInvalid(chknumb, httpCode, 'UNKNOWN_ERROR', formattedDetail, 'player', detail);
                break;
        }
    });
}

const HLS_CAUSE_MAP = {
    manifestLoadError: 'Failed to fetch playlist (CORS block, broken URL, expired token, or server error).',
    manifestLoadTimeOut: 'Manifest request timed out before the streaming server responded.',
    manifestParsingError: 'Playlist syntax is malformed, empty, missing #EXTM3U, or lacks active media segments.',
    levelLoadError: 'Master playlist loaded, but a quality variant playlist failed to load.',
    levelLoadTimeOut: 'Quality variant playlist request timed out.',
    fragLoadError: 'Media segments (.ts/.m4s) failed to download or the live encoder stopped pushing.',
    fragLoadTimeOut: 'Media segment download timed out.',
    bufferStalledError: 'Playback stalled while waiting for media buffer data.',
    bufferAppendError: 'Browser failed to decode or append media segments.',
};

const HTTP_CAUSE_MAP = {
    '403': 'Access forbidden (403): Expired auth token, geo-restriction, or missing permission.',
    '404': 'Stream not found (404): Incorrect playback URL, broken path, or channel removed.',
    '405': 'Method not allowed (405): Server rejected the request method.',
    '410': 'Stream gone (410): Endpoint is no longer available.',
    '500': 'Origin or CDN edge server returned an internal server error (500).',
    '502': 'Bad gateway (502): CDN edge could not reach the origin stream server.',
    '503': 'Service unavailable (503): Streaming server is overloaded or offline.',
    '504': 'Gateway timeout (504): Origin server took too long to respond to the CDN.',
};

const TYPE_CAUSE_MAP = {
    CORS_ERROR: 'Origin server is missing Access-Control-Allow-Origin headers or stream is unreachable.',
    TIMEOUT: 'Origin or CDN did not respond before the request timed out.',
    INVALID_M3U8: 'Downloaded response is missing #EXTM3U (likely an HTML error page or malformed playlist).',
    HLS_UNSUPPORTED: 'This browser does not support HLS playback natively or via MediaSource.',
    INVALID_URL: 'Channel entry has a missing or invalid stream URL.',
    NETWORK_ERROR: 'Network request failed or was blocked by the browser.',
    MEDIA_ERROR: 'Media decoding or buffer error occurred during playback.',
};

function getErrorCause(errorType, errorCode, detail) {
    if (detail && HLS_CAUSE_MAP[detail]) {
        return HLS_CAUSE_MAP[detail];
    }
    if (errorCode && HTTP_CAUSE_MAP[String(errorCode)]) {
        return HTTP_CAUSE_MAP[String(errorCode)];
    }
    return TYPE_CAUSE_MAP[errorType] || 'Unable to load or parse the stream.';
}

function formatHlsDetail(detail) {
    return String(detail)
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/[_-]+/g, ' ')
        .replace(/^./, (ch) => ch.toUpperCase());
}

export function reportHlsUnsupported(chknumb) {
    markChannelInvalid(chknumb, '', 'HLS_UNSUPPORTED', 'HLS is not supported in this browser.');
}

function getChannelErrorCategory(id, fallbackType = '') {
    const record = channelErrors.get(String(id || ''));
    if (record && record.check) {
        return record.check.errorType === 'CORS_ERROR' ? 'error-cors' : 'error-broken';
    }
    if (record && record.player) {
        return record.player.errorType === 'CORS_ERROR' ? 'error-cors' : 'error-broken';
    }
    return fallbackType === 'CORS_ERROR' ? 'error-cors' : 'error-broken';
}

function markChannelInvalid(chknumb, errorCode, errorType, errormsg, source = 'check', detail = '') {
    const id = String(chknumb || '');
    const record = channelErrors.get(id) || {};
    errorSeq += 1;
    record[source] = {
        errorType,
        errorCode: String(errorCode || ''),
        errorMsg: String(errormsg || 'Invalid stream'),
        cause: getErrorCause(errorType, errorCode, detail),
        seq: errorSeq,
    };
    channelErrors.set(id, record);

    const item = findMenuItem(chknumb);
    if (!item) return;

    const categoryClass = getChannelErrorCategory(id, errorType);
    item.classList.add('invalid', categoryClass);
    item.classList.remove(categoryClass === 'error-cors' ? 'error-broken' : 'error-cors');
    item.setAttribute('data-ernum', String(errorCode || ''));
    item.setAttribute('data-ertype', String(errorType || ''));
    item.setAttribute('data-ererr', String(errormsg || 'Invalid stream'));

    if (item.classList.contains('active')) {
        renderErrorDisplay(item);
    }
}

/**
 * Render only the latest final error from the stream check and HLS player
 * for the given channel inside #errordisplay (newest on top).
 * @param {HTMLElement} item
 */
export function renderErrorDisplay(item) {
    const errorDisplay = document.getElementById('errordisplay');
    if (!errorDisplay || !item) return;

    const id = String(item.getAttribute('data-number') || '');
    const record = channelErrors.get(id);
    const entries = [];

    if (record && record.check) {
        entries.push(record.check);
    }
    if (record && record.player) {
        entries.push(record.player);
    }

    if (entries.length === 0) {
        const fallbackType = item.getAttribute('data-ertype') || 'STREAM_ERROR';
        const fallbackCode = item.getAttribute('data-ernum') || '';
        entries.push({
            errorType: fallbackType,
            errorCode: fallbackCode,
            errorMsg: item.getAttribute('data-ererr') || 'Unable to load stream',
            cause: getErrorCause(fallbackType, fallbackCode, ''),
            seq: 0,
        });
    }

    const categoryClass = getChannelErrorCategory(id, item.getAttribute('data-ertype') || '');

    errorDisplay.innerHTML = '';

    const box = document.createElement('div');
    box.className = 'errordisplay-box';

    const iconEl = document.createElement('div');
    iconEl.className = 'errordisplay-icon';
    iconEl.setAttribute('role', 'img');
    iconEl.setAttribute('aria-label', categoryClass === 'error-cors' ? 'CORS blocked stream' : 'Broken stream');
    iconEl.innerHTML =
        '<svg viewBox="4.5 -3 180 100" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-miterlimit="10" aria-hidden="true">' +
        '<path d="M92,33.9l9.2-9.2c4.3-4.2,11.3-4.2,15.6,0h0c4.3,4.3,4.3,11.3,0,15.6l-12,12c-4.3,4.3-11.3,4.3-15.6,0h0"/>' +
        '<path d="M95.5,61.5l-7.8,7.8c-4.3,4.3-11.3,4.3-15.6,0h0c-4.1-4.3-4.1-11.3,0-15.6l11.3-11.3c4.3-4.3,11.3-4.3,15.6,0h0"/>' +
        '<line x1="102" y1="65.5" x2="102" y2="71.5"/>' +
        '<line x1="105.7" y1="63.5" x2="110" y2="67.7"/>' +
        '<line x1="107" y1="59.5" x2="113" y2="59.5"/>' +
        '<line x1="84" y1="30.5" x2="84" y2="24.5"/>' +
        '<line x1="80.2" y1="32.5" x2="76" y2="28.3"/>' +
        '<line x1="79" y1="36.5" x2="73" y2="36.5"/>' +
        '</svg>';
    box.appendChild(iconEl);

    entries.forEach((entry, index) => {
        if (index > 0) {
            const headingEl = document.createElement('div');
            headingEl.className = 'errordisplay-heading';
            headingEl.textContent = 'Reason';
            box.appendChild(headingEl);
        }

        const entryEl = document.createElement('div');
        entryEl.className = 'errordisplay-entry';

        const msgEl = document.createElement('div');
        msgEl.className = 'errordisplay-msg';
        msgEl.textContent = entry.errorMsg;

        const typeEl = document.createElement('div');
        typeEl.className = 'errordisplay-type';
        typeEl.textContent = entry.errorCode ? `${entry.errorType} (${entry.errorCode})` : entry.errorType;

        entryEl.appendChild(msgEl);
        entryEl.appendChild(typeEl);

        if (entry.cause) {
            const causeEl = document.createElement('div');
            causeEl.className = 'errordisplay-cause';
            causeEl.textContent = `${entry.cause}`;
            entryEl.appendChild(causeEl);
        }

        box.appendChild(entryEl);
    });

    errorDisplay.appendChild(box);
    errorDisplay.classList.remove('error-cors', 'error-broken');
    errorDisplay.classList.add('erdisplay', categoryClass);
}
