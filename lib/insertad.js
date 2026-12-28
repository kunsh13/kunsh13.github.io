export function insertAds(menu) {
    const items = Array.from(menu.children);
    items.forEach((item, index) => {
        if ((index + 1) % 10 === 0) {
            const adItem = document.createElement("li");
            adItem.classList.add("advert");
            adItem.dataset.title = "Ad";
            adItem.innerHTML = "<script>/* Google AdSense */</script>";
            menu.insertBefore(adItem, item.nextSibling);
        }
    });
}
