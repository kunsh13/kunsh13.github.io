import { GOOGLE_CLOUD_CONFIG } from "./googleconfig.js";

// Managed in lib/googleconfig.js (GOOGLE_CLOUD_CONFIG.oauthClientId).
export const GOOGLE_CLIENT_ID = GOOGLE_CLOUD_CONFIG.oauthClientId;

export function isGoogleAuthConfigured() {
    return (
        typeof GOOGLE_CLIENT_ID === "string" &&
        GOOGLE_CLIENT_ID.endsWith(".apps.googleusercontent.com") &&
        !GOOGLE_CLIENT_ID.startsWith("YOUR_GOOGLE_CLIENT_ID")
    );
}

/**
 * Decode a Google Identity Services JWT payload in the browser (for display info).
 * @param {string} jwt
 * @returns {object|null}
 */
export function decodeJwtPayload(jwt) {
    if (!jwt || typeof jwt !== "string") {
        return null;
    }
    const parts = jwt.split(".");
    if (parts.length !== 3) {
        return null;
    }
    try {
        const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
        const binary = atob(padded);
        const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
        return JSON.parse(new TextDecoder().decode(bytes));
    } catch (err) {
        console.error("Failed to decode Google credential:", err);
        return null;
    }
}

/**
 * Render the Google Sign-In button inside the provided container element.
 * @param {HTMLElement} container
 * @param {{ onSuccess: (profile: object) => void, onError: (message: string) => void }} callbacks
 */
export function renderGoogleSignInButton(container, { onSuccess, onError }) {
    if (!container) {
        return;
    }

    if (!isGoogleAuthConfigured()) {
        const fallbackBtn = document.createElement("button");
        fallbackBtn.type = "button";
        fallbackBtn.id = "googleSignInBtn";
        fallbackBtn.className = "authdisplay-btn authdisplay-google-fallback";
        fallbackBtn.innerHTML =
            '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' +
            '<path fill="#4285F4" d="M23.49 12.27c0-.82-.07-1.64-.21-2.44H12v4.62h6.45a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.8z"/>' +
            '<path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.11A12 12 0 0 0 12 24z"/>' +
            '<path fill="#FBBC05" d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58V6.6H1.28a12 12 0 0 0 0 10.8l4-3.11z"/>' +
            '<path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.11C6.23 6.87 8.88 4.76 12 4.76z"/>' +
            '</svg>' +
            '<span>Sign in with Google</span>';

        fallbackBtn.addEventListener("click", () => {
            onError("Set GOOGLE_CLIENT_ID in lib/googleauth.js to enable Google Sign-In.");
        });
        container.appendChild(fallbackBtn);
        return;
    }

    let attempts = 0;
    const maxAttempts = 50;

    const mount = () => {
        if (window.google && window.google.accounts && window.google.accounts.id) {
            window.google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: (response) => {
                    const profile = decodeJwtPayload(response && response.credential);
                    if (!profile) {
                        onError("Google sign-in failed. Could not read user profile.");
                        return;
                    }
                    onSuccess(profile);
                },
            });

            container.innerHTML = "";
            window.google.accounts.id.renderButton(container, {
                theme: "filled_black",
                size: "large",
                width: Math.min(320, Math.max(220, container.clientWidth || 320)),
                text: "signin_with",
                shape: "rectangular",
            });
            return;
        }

        attempts += 1;
        if (attempts < maxAttempts) {
            setTimeout(mount, 150);
        } else {
            onError("Google Sign-In library failed to load.");
        }
    };

    mount();
}

export function signOutGoogle() {
    if (window.google && window.google.accounts && window.google.accounts.id) {
        window.google.accounts.id.disableAutoSelect();
    }
}
