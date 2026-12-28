export function addShortkeys(video) {
    document.addEventListener("keydown", (e) => {
        switch (e.key) {
            case " ":
                video.paused ? video.play() : video.pause();
                break;
            case "ArrowLeft":
                video.currentTime -= 10;
                break;
            case "ArrowRight":
                video.currentTime += 10;
                break;
            case "-":
                video.playbackRate -= 0.1;
                break;
            case "=":
                video.playbackRate += 0.1;
                break;
            case "ArrowUp":
                video.volume = Math.min(video.volume + 0.1, 1);
                break;
            case "ArrowDown":
                video.volume = Math.max(video.volume - 0.1, 0);
                break;
        }
    });
}
