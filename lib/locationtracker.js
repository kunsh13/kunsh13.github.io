export async function trackUser() {
    const infoDiv = document.getElementById("info");
    const response = await fetch("https://ipinfo.io/json?token=YOUR_API_TOKEN");
    const data = await response.json();

    infoDiv.innerHTML ='<p>IP: '+ data.ip +'</p><p>Location:'+ data.city +','+ data.country +'</p><p>ISP: '+ data.org +'</p>';
}
