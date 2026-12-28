export function displayActiveUsers() {
    const infoDiv = document.getElementById("info");
    infoDiv.innerHTML +='<p>Active Users: '+ Math.floor(Math.random() * 100)+' </p>';
}
