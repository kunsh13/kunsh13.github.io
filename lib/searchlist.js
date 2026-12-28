export function setupSearch() {
    const searchbox = document.getElementById("searchbox");
    const menu = document.getElementById("menu");
    const input = document.createElement("input");
    searchbox.appendChild(input);

    input.addEventListener("input", () => {
        const query = input.value.toLowerCase();
        menu.querySelectorAll("li").forEach((li) => {
            li.style.display = li.dataset.title.toLowerCase().includes(query) ? "" : "none";
        });
    });
}
