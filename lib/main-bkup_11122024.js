import { checkURLFn } from './mediaerror.js';

async function loadMedia() {

    const response = await fetch("./lib/media.json");
    const getchnl = await response.json();

    var chnumb = 0;
    let chtitle = ""; 
    let chname = "";
    var chmenu = "menu";
    //const chUrl = getchnl[chnumb]['url'];
    //const chImg = getchnl[chnumb]['image'];

    //var vidobj = document.getElementById('myvideo');   
    var vidobj = document.getElementById('myvideo');

    /*Create right menu data*/
    const menu = document.getElementById(chmenu);
    menu.innerHTML = "";

    getchnl.forEach(newmenu);

    function newmenu(item, index) {
        const menuItem = document.createElement("li");
        menuItem.dataset.number = index;
        menuItem.dataset.category = item.category;
        menuItem.dataset.title = item.name;
        menuItem.innerHTML = "<div class='thumbimg'><img src="+ item.image+" title="+ item.name +" width='100%' height='100%'></div>";
        //menuItem.addEventListener("click", () => playMedia(index,item));
        menu.appendChild(menuItem);
        checkURLFn( item , item.name , item.url);
    }
 
    //Force browser memory
    localStorage.setItem('ChHistory5','3');
    
    let browserMemory = localStorage.getItem('ChHistory5'); 
    //alert(browserMemory);
    if (browserMemory !== null) { chnumb = browserMemory;}
    else { chnumb = 0 }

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
            //channelInfoHide();
        }
        item.addEventListener('click', function() {
            //alert(dnumb);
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
        //channelInfoHide();
       
        item.classList.add("active");
        item.classList.add("selected");

        localStorage.setItem('ChHistory5', chnumb);
        channelInfo(chnumb,getchnl,chname);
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
        const active = document.querySelector('.active');
        if (active) {
            active.scrollIntoView({block:'center',inline:'center',behavior:'auto'});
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
               // hlsPlayer(chUrl);
/*
        else if (getchnl[chnumb][3].indexOf('.mpd') !== -1) 
                {var srctype = "application/dash+xml";
                html5Video(chnumb,srctype); }
                
        else if(getchnl[chnumb][3].indexOf('youtube') !== -1)
                    { iframeVideo(chnumb) }

        else {var srctype = "audio/mp3";
                html5Video(chnumb,srctype); } */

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
        document.getElementById('preInfo').style.display = "block";
        document.getElementById('currentInfo').style.display = "block";
        setTimeout(function(){
            document.getElementById('preInfo').style.display = "none";
            document.getElementById('currentInfo').style.display = "none";
          },10000)
    }



    /*Set video background image*/
    function setBGimg(chnumb){
        vidobj.setAttribute("style", "background-image:url("+ getchnl[chnumb]['image'] +")" );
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
        videlem.setAttribute('autoplay', 'true');
        videlem.setAttribute('loop', 'true');
        videlem.setAttribute('tabindex', '-1');
        videlem.setAttribute('playsinline', 'playsinline');
        videlem.setAttribute('playsinline', 'true');
        videlem.setAttribute('controls', 'true');
        videlem.setAttribute('object-fit', 'cover');
        videlem.setAttribute('muted', 'false');
        videlem.setAttribute('class', 'video-js video-bgimg');
        videlem.setAttribute("poster", getchnl[chnumb]['image']);

        
        var vidsrc = document.createElement('source');
        videlem.appendChild(vidsrc);
        //vidsrc.setAttribute("src", getchnl[chnumb][3]);
        vidsrc.setAttribute('type', srctype );

        hlsPlayer(getchnl[chnumb]['url']);
    }



    function hlsPlayer(url) {

        const video = document.getElementById('vidZ');
        const videoSrc = url;

        if (Hls.isSupported()) {
            const hls = new Hls();
            hls.loadSource(videoSrc);
            hls.attachMedia(video);

            hls.on(Hls.Events.MANIFEST_PARSED, function () {
                console.log('HLS Manifest successfully loaded');
                video.play();
            });

            hls.on(Hls.Events.ERROR, function (event, data) {
                console.error('HLS.js Error:', data);
            });
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            // Native HLS support (Safari)
            video.src = videoSrc;
            video.addEventListener('loadedmetadata', function () {
                video.play();
            });
        } else {
            console.error('HLS.js is not supported, and no native HLS support detected.');
        }

    }





    function removeHtml5Video() {
    
        if ( vidobj.getElementsByTagName('video').length > 0) {
            var videoElement = document.getElementById('vidZ');
            videoElement.pause();
            videoElement.removeAttribute('src');
            vidobj.innerHTML = '';
            videoElement.remove();

           var posterElement = document.getElementById('myvideo');
           posterElement.removeAttribute('style');
            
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

// Initialize
loadMedia();
