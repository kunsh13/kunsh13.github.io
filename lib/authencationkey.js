export async function validateApiKey(token) {
    const response = await fetch("./lib/apikeytoken.json");
    const keys = await response.json();
    return keys.find((key) => key.token === token);
}


// Load API keys from JSON
/*export async function loadAuthKeys() {
    const response = await fetch('apikeytoken.json');
    return response.json();
}
*/