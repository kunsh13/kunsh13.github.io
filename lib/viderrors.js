export async function checkURLFn(chknumb,name,m3u8Url) {
//const videoElement = document.querySelector(videoElementSelector);
var videoElement = document.getElementById('myvideo');
const errorLog = document.querySelector('#errorLog');

    try {
    // Check if browser supports HLS natively
    //if (videoElement.canPlayType('application/vnd.apple.mpegurl')) {
    if (videoElement.canPlayType('application/x-mpegURL')) {
        videoElement.src = m3u8Url;
    } else if (Hls.isSupported()) {
        const hls = new Hls();
        hls.attachMedia(videoElement);

        // Load the m3u8 file
        hls.loadSource(m3u8Url);

        // Handle errors during playback
        hls.on(Hls.Events.ERROR, (event, data) => {
            if (data.fatal) {
                switch (data.type) {
                    case Hls.ErrorTypes.NETWORK_ERROR:
                        console.log(name);
                        chkList(chknumb);
                        console.error("Network error:", data.details);
                        addInvalidClass(videoElement, errorLog, 'Network Error: '+ data.details );
                        break;
                    case Hls.ErrorTypes.MEDIA_ERROR:
                        chkList(chknumb);
                        console.log(name);
                        console.error("Media error:", data.details);
                        addInvalidClass(videoElement, errorLog, 'Media Error: '+ data.details);
                        break;
                    default:
                        console.log(name);
                        chkList(chknumb);
                        console.error("Unknown error:", data.details);
                        addInvalidClass(videoElement, errorLog, 'Unknown Error: '+ data.details);
                        break;
                }
            }
        });
    } else {
        console.error('HLS is not supported in this browser.');
        addInvalidClass(videoElement, errorLog, 'HLS is not supported in this browser.');
        chkList(chknumb);
    }

    } catch (error) {
        // Handle fetch-related errors
        console.log(name);
        console.error('Fetch error:', error.message);
        if (error.message.includes("CORS")) {
            chkList(chknumb);
            addInvalidClass(videoElement, errorLog, 'CORS Error: Ensure proper CORS headers are set.');
        } else {
            chkList(chknumb);
            addInvalidClass(videoElement, errorLog, 'Fetch Error: '+ error.message);
        }
    }

    
    function chkList(chknumb) {
        const listItems = document.querySelectorAll('#menu li')
        for(let i = 0; i < listItems.length; i += 1){
            if(listItems[i].getAttribute('data-chnum').includes(chknumb)){
                    listItems[i].classList.add("invalid")
                }
            }
        }
}

    function addInvalidClass(element, logElement, message) {
    if (element) {
        element.classList.add('invalid');
    }
    if (logElement) {
        logElement.textContent = message;
    }
    }





/*

// Example usage
initializeVideoPlayer(
"https://travelxp-travelxp-1-eu.xiaomi.wurl.tv/playlist.m3u8", // Replace with a valid m3u8 file URL
"#videoPlayer",
"#errorLog"
);
*/