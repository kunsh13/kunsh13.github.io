export async function playerLayout() {

    //var ChInfo = document.getElementById("currentInfo");
    const sectionA = document.querySelector('section');

    /*create video placeholder*/
    var mainelem = document.createElement('main');
    sectionA.appendChild(mainelem);



    
    //const sectionA = document.querySelector('section');
    //const sectionA = document.getElementsByTagName('section')[0];

    var navelem = document.createElement('nav');
    sectionA.appendChild(navelem);

    let newmenu = document.createElement('ul');
    navelem.appendChild(newmenu);
    newmenu.setAttribute('id', 'menu');

    var maindiv = document.createElement('div');
    mainelem.appendChild(maindiv);
    maindiv.setAttribute('id', 'myvideo');

    var indiv = document.createElement('div');
    maindiv.appendChild(indiv);
    indiv.setAttribute('id', 'vidZ_html5_api');

    /*create error modal*/
    var errorInfo = document.createElement('div');
    mainelem.appendChild(errorInfo);
    errorInfo.setAttribute('id', 'errordisplay');
    errorInfo.setAttribute('class', 'errorVid');






    // /*create Picture-in-Picture button*/
    // let pipbutt = document.createElement('button');
    // mainelem.appendChild(pipbutt);
    // pipbutt.setAttribute('type', 'button');
    // pipbutt.setAttribute('class', 'pipbutt');
    // pipbutt.setAttribute('id', 'pipbuttZ');
    // pipbutt.setAttribute('title', 'Picture-in-Picture');
    // pipbutt.setAttribute('aria-label', 'Toggle Picture-in-Picture');
    // pipbutt.setAttribute('aria-pressed', 'false');

    /*create channel info bar*/
    var currentInfo = document.createElement('div');
    sectionA.appendChild(currentInfo);
    currentInfo.setAttribute('id', 'currentInfo');

    /*aside - search - filter round button and box*/
    var asideelem = document.createElement('aside');
    sectionA.appendChild(asideelem);

    /*create search smart button*/
    let buttelem = document.createElement('div');
    asideelem.appendChild(buttelem);
    buttelem.setAttribute('class', 'searchbutt');
    buttelem.setAttribute('id', 'searchbuttZ');
    buttelem.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';

    /*create search box and filter list*/
    let searchelem = document.createElement('div');
    asideelem.appendChild(searchelem);
    searchelem.setAttribute('class', 'searchbox');


}


// Initialize
playerLayout();