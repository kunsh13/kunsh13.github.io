import { checkURLFn, renderErrorDisplay, attachHlsErrorHandler, reportHlsUnsupported } from './mediaerror.js';
//import { checkURLFn } from './viderrors.js';

async function getChannels() {
    if (Array.isArray(window.__k13Channels)) {
        return window.__k13Channels;
    }
    const response = await fetch("./lib/media.json");
    const channels = await response.json();
    window.__k13Channels = channels;
    return channels;
}

/**
 * Render all channels in #menu in a disabled (locked) state prior to API key authentication.
 */
export async function loadChannelMenuPreview() {
    const getchnl = await getChannels();
    const menu = document.getElementById("menu");
    if (!menu) return;

    menu.innerHTML = "";
    getchnl.forEach((item, index) => {
        const menuItem = document.createElement("li");
        menuItem.dataset.number = index;
        menuItem.dataset.category = item.category;
        menuItem.dataset.title = item.name;
        menuItem.setAttribute('tabindex', '-1');
        menuItem.classList.add('disabled');
        menuItem.setAttribute('aria-disabled', 'true');
        menuItem.setAttribute('title', 'Enter API key to unlock channels');
        menuItem.innerHTML = "<div class='thumbimg'><img src=" + item.image + " title=" + item.name + " width='100%' height='100%'></div>";
        menu.appendChild(menuItem);
    });
}

export async function startMediaSession() {

    const getchnl = await getChannels();
    const channelLimit = Number.isFinite(window.__k13ChannelLimit) && window.__k13ChannelLimit > 0
        ? window.__k13ChannelLimit
        : getchnl.length;

    const preinfoChnlCount = document.getElementById("preinfoChnlCount");
    if (preinfoChnlCount) {
        preinfoChnlCount.textContent = channelLimit < getchnl.length
            ? `Channels: ${channelLimit} / ${getchnl.length}`
            : `Channels: ${getchnl.length}`;
    }

    var chnumb = 0;
    let chtitle = ""; 
    let chname = "";
    var chmenu = "menu";
    //const chUrl = getchnl[chnumb]['url'];
    //const chImg = getchnl[chnumb]['image'];

    //var vidobj = document.getElementById('myvideo');   
    var vidobj = document.getElementById('myvideo');
    removeHtml5Video();

    /*Create right menu data*/
    const menu = document.getElementById(chmenu);
    menu.innerHTML = "";

    getchnl.forEach(newmenu);

    function newmenu(item, index) {
        const menuItem = document.createElement("li");
        const isLocked = index >= channelLimit;
        menuItem.dataset.number = index;
        menuItem.dataset.category = item.category;
        menuItem.dataset.title = item.name;
        menuItem.setAttribute('tabindex', isLocked ? '-1' : index);//TV remote support
        if (isLocked) {
            menuItem.classList.add('disabled');
            menuItem.setAttribute('aria-disabled', 'true');
            menuItem.setAttribute('title', 'Channel locked for this API key');
        }

        menuItem.innerHTML = "<div class='thumbimg'><img src="+ item.image+" title="+ item.name +" width='100%' height='100%'></div>";
        //menuItem.addEventListener("click", () => playMedia(index,item));
        menu.appendChild(menuItem);
        checkURLFn( index , item.name , item.url);
    }
 
    let browserMemory = localStorage.getItem('ChHistory5');
    const parsedCh = browserMemory !== null ? parseInt(browserMemory, 10) : 0;
    chnumb = Number.isFinite(parsedCh) && parsedCh >= 0 && parsedCh < channelLimit ? parsedCh : 0;

   // alert(chnumb);

   // rightNav(chnumb);
    //playMedia(chUrl);
    sourceFormat(chnumb);
   // alert(chnumb);

    /*Right menu events*/
  ///  function rightNav(chnumb) {

    var myUl = document.getElementById(chmenu);
    var myLi = myUl.querySelectorAll('LI');
   //alert(chnumb);

    myLi.forEach(item => {
     
        /*Find and make yellow active channel */
        var dnumb = item.getAttribute('data-number');
        var dname = item.getAttribute('data-title');
        //alert(dnumb);
        if ( chnumb == dnumb ){
        
            item.classList.add("active");
            item.classList.add("selected");
            channelInfo(dnumb,getchnl,dname);
            //channelInfo(dnumb,dname,dname);
            channelInfoHide();
        }
        item.addEventListener('click', function() {
            if (item.classList.contains('disabled')) {
                return;
            }
            myChannel(item,dnumb,getchnl,dname);
        })
    })

 //   }

/*
    function loadbrowserMemory(getchnl,chnumb) {

    const browserMemory = localStorage.getItem("ChHistory2");
    if (browserMemory !== null) {
        //const chnumb = parseInt(browserMemory, 1);
        playMedia(getchnl[chnumb], chnumb, getchnl);
    }
    }
*/
    function myChannel(item,chnumb,getchnl,chname){

//           alert(chnumb);     
        //alert('click on this');
        removeActive();
        removeHtml5Video();
        //removeiframeVideo();
        //searchBox();//07122024

       
        item.classList.add("active");
        item.classList.add("selected");


        var myErrdialog = document.getElementById("errordisplay");
        //myErrdialog.classList.remove("errorVid");
        myErrdialog.classList.remove("erdisplay", "error-cors", "error-broken");
        myErrdialog.innerHTML = "";
        
        if(item.classList.contains('invalid') && item.classList.contains('active')) {
        renderErrorDisplay(item);
        //myErrdialog.classList.add("errorVid"); 
               }

    function errordisplay(toggle){

        var myErrdialog = document.getElementById("errordisplay");
        myErrdialog.classList.remove("errorVid");

    };

        



        

        localStorage.setItem('ChHistory5', chnumb);
        channelInfo(chnumb,getchnl,chname);
        channelInfoHide();
        //sourceFormat(chnumber); 

 

        sourceFormat(chnumb);
        //setBGimg(chnumber);


        //alert('Clicked on: '+ chnumb);
        // document.querySelectorAll("#menu li").forEach((li) => li.classList.remove("active"));
        // document.querySelector("#menu li[data-number="+ chnumb +"]").classList.add("active");

    }


/*
    function playMedia(item,chnumb) {

        var chname = item.name;
        var churl = item.url;

        hlsPlayer(churl);

        /*if (item.url.endsWith(".m3u8")) {
            video.src = item.url;
            video.type = "application/x-mpegURL";
        } else {
            console.error("Unsupported media type");
        }*/
   //  }
    
    /*Keep active channel in middle of the screen*/ 
    navMidscroll();
    
    function navMidscroll(){ 
        const nav = document.querySelector('nav');
        const active = document.querySelector('.active');
        if (nav && active) {
            const navRect = nav.getBoundingClientRect();
            const activeRect = active.getBoundingClientRect();
            const targetTop = nav.scrollTop + (activeRect.top - navRect.top) - (nav.clientHeight / 2) + (activeRect.height / 2);
            nav.scrollTop = Math.max(0, targetTop);
        }
    }
    



  //identify URL is m3u8 or youtube or mp3 radio and
    //create respective player component
    function sourceFormat(chnumb){

        navMidscroll();
        //alert(chnumb);
        if (getchnl[chnumb]['url'].indexOf('.m3u8') !== -1) 
                {var srctype = "application/x-mpegURL";
                html5Video(chnumb,srctype); }
        else {
                var srctype = "audio/mp3";
                html5Video(chnumb,srctype); }

    }



    /*Channel Info text*/
    function channelInfo(chnumb,getchnl,chname){
        var infoTip = document.getElementById("currentInfo");
        infoTip.innerHTML = '<ul><li>'+chname+'</li><li>'+ chnumb +' / '+ getchnl.length +' Channels</li></ul><span></span>';

        document.title = chname;
        //googleAnalytics();
    }

    /*Channel yellow Info text hide*/
    function channelInfoHide(){
        //alert('hide info');

      // const preinfo = document.querySelectorAll('.preInfo');
      // preinfo.style.display = "block";

        document.getElementById('currentInfo').style.display = "block";
        setTimeout(function(){
           document.getElementById('currentInfo').style.display = "none";
           const preinfo = document.getElementById('preinfo');
           if (preinfo && !preinfo.contains(document.activeElement)) {
               preinfo.style.display = "none";
           }
          },10000)
    }



    /*Set video background image*/
    function setBGimg(chnumb){
        vidobj.setAttribute("style", "background-image:url('"+ getchnl[chnumb]['image'] +"')" );
    }





    /*Create video file*/
    //var vidobj = document.getElementById('myvideo');

    //html5Video();

    /*Start to create virtual video*/
    function html5Video(chnumb,srctype) {
        

        //vidobj.setAttribute("style", "background-image:url("+ getchnl[chnumb]['image'] +")" );
        setBGimg(chnumb);
        var videlem = document.createElement('video');
        vidobj.appendChild(videlem);
        videlem.setAttribute('id', 'vidZ');
        videlem.setAttribute('preload', 'auto');
        videlem.setAttribute('controls','true');
        videlem.setAttribute('autoplay', 'true');
        videlem.setAttribute('loop', 'true');
        videlem.setAttribute('tabindex', '-1');
        videlem.setAttribute('playsinline', 'playsinline');
        videlem.setAttribute('playsinline', 'true');
        //videlem.setAttribute('controls', 'true');
        videlem.setAttribute('object-fit', 'cover');
        videlem.setAttribute('muted', 'false');
        videlem.setAttribute('class', 'video-js video-bgimg');
        videlem.setAttribute("poster", getchnl[chnumb]['image']);

        
        var vidsrc = document.createElement('source');
        videlem.appendChild(vidsrc);
        vidsrc.setAttribute('type', srctype );

        if (srctype === "application/x-mpegURL") {
            hlsPlayer(getchnl[chnumb]['url'], chnumb);
        } else {
            const mediaUrl = getchnl[chnumb]['url'];
            vidsrc.setAttribute("src", mediaUrl);
            videlem.src = mediaUrl;
            videlem.play().catch(() => {});
        }
    }



    function hlsPlayer(url, chnumb) {

        const video = document.getElementById('vidZ');
        const videoSrc = url;

        if (Hls.isSupported()) {
            const hls = new Hls();
            video._hlsInstance = hls;
            video.dispatchEvent(new CustomEvent('vidui:hlsready', { detail: { hls }, bubbles: true }));
            hls.loadSource(videoSrc);
            hls.attachMedia(video);

            hls.on(Hls.Events.MANIFEST_PARSED, function () {
                console.log('HLS Manifest successfully loaded');
                video.play();
            });

            hls.on(Hls.Events.ERROR, function (event, data) {
                console.error('HLS.js Error:', data);
            });
            attachHlsErrorHandler(hls, chnumb);
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            // Native HLS support (Safari)
            video.src = videoSrc;
            video.addEventListener('loadedmetadata', function () {
                video.play();
            });
        } else {
            console.error('HLS.js is not supported, and no native HLS support detected.');
            reportHlsUnsupported(chnumb);
        }

    }





    function removeHtml5Video() {
        const existingVideos = vidobj ? vidobj.querySelectorAll('video') : [];
        existingVideos.forEach((videoElement) => {
            if (videoElement._hlsInstance) {
                videoElement._hlsInstance.destroy();
                videoElement._hlsInstance = null;
            }
            videoElement.pause();
            videoElement.removeAttribute('src');
            videoElement.remove();
        });
        if (vidobj) {
            vidobj.innerHTML = '';
            vidobj.removeAttribute('style');
        }
    }
        
    function removeiframeVideo() {
        if ( vidobj.getElementsByTagName('iframe').length > 0) {
            var videoElement = document.getElementById('vidZ');
            vidobj.innerHTML = '';
            videoElement.remove();
        }
    }
    
    function removeActive() {
        
        //var getMenu = document.getElementById(chMenu);
        var getMenu = document.getElementById('menu');
        var getList = getMenu.querySelectorAll("LI");

        getList.forEach(function(elem) {
            elem.classList.remove("active");
        });
    }
















}
