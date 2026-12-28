export async function searchFn() {

    //const RightMenuLi = document.querySelectorAll('#menu li');
    const searchBox = document.querySelector('.searchbox');

   // alert(RightMenuLi );
    //Search box show hide toggle 
    function ShowHideYellow(){
        
        searchBox.classList.toggle("show");
        searchBox.classList.remove("hide");

        /*Channel Info text hide*/
        var preInfo = document.getElementById('preinfo');
        preInfo.style.display = "block";

        var currInfo = document.getElementById('currentInfo');
        currInfo.style.display = "block";

        if (searchBox.style.display === "block") {
            searchBox.style.display = "none";
            currInfo.style.display = "none";
            preInfo.style.display = "none";
          } else {
            searchBox.style.display = "block";
            currInfo.style.display = "block";
            preInfo.style.display = "block";
          }
}

/*Search button*/
var buttelem = document.getElementById('searchbuttZ');
buttelem.addEventListener('click',function(){

    searchBox.innerHTML = '<span><input type="text" id="inptbx" autocomplete="off" autocomplete="false" placeholder="Search..."></span><ul id="filterList"><li>Welcome</li><li>News</li><li>Regional</li><li>Lifestyle</li><li>Fun</li><li>Music</li><li>Movies</li><li>InternetRadio</li></ul>';
    
    var KeyText = document.getElementById("inptbx");
    var myul = document.getElementById("menu");
    var myli = myul.getElementsByTagName("li");

    ShowHideYellow();
    SearchKeyword();
    filterKeyword();

    //$(".not-found").remove();

    //Right menu show all channels
    for(let i = 0; i < myli.length; i += 1){
        myli[i].style.display = "block";}

    navMidscroll();

    //https://codepen.io/Gobi_Ilai/pen/vZraJm
    //https://codepen.io/TheTomMarti/pen/mvWGyZ

    /*search text in menu*/
    var buttelem = document.querySelector(".searchbutt");
    buttelem.addEventListener('click', SearchKeyword)

    function SearchKeyword() {
        KeyText.focus();
        KeyText.addEventListener('input', showResult);
    }

    function showResult(){
        var filter = KeyText.value.toUpperCase();
        for (let i = 0; i < myli.length; i++) {
            if (myli[i].innerHTML.toUpperCase().indexOf(filter) > -1) {
                myli[i].style.display = "block";
            } else {
                myli[i].style.display = "none";
            }
            }
    }

    //filter Genre from search box
    function filterKeyword() {
        
        // target.innerText
        const listItems = document.querySelectorAll('#filterList li');
        var RightUl = document.getElementById("menu");
        var Rightli = RightUl.getElementsByTagName("li");

        listItems.forEach(item => {

            item.addEventListener('click', function(event) {
                const text = event.target.textContent;
               // alert(text);

                for(let i = 0; i < Rightli.length; i += 1){
                    if(Rightli[i].getAttribute('data-category').toLowerCase().includes( text.toLowerCase() ))
                            {  Rightli[i].style.display = "block"; }
                    else    {  Rightli[i].style.display = "none";  }
                    }
            });
        });
    }
});


//Middle align current channel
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


}

// Initialize
searchFn();