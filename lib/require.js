import { validateApiKey } from "./authencationkey.js";
import { clearAnalyticsUser, loadGoogleServices, setAnalyticsUser, trackEvent } from "./googleconfig.js";
import {
    buildFirebaseSession,
    deletePremiumKeyFirebase,
    formatAuthError,
    getCurrentFirebaseUser,
    savePremiumKeyFirebase,
    signInWithGoogleFirebase,
    signOutFirebase,
    syncFirebaseUserProfile,
} from "./firebaseauth.js";

const AUTH_STORAGE_KEY = "K13AuthToken";
const GOOGLE_USER_STORAGE_KEY = "K13GoogleUser";
const DEFAULT_FREE_TRIAL_KEY = {
    name: "Free trial",
    token: "Free",
    status: "online",
    message: "Authentication for 50 channels",
    chnlcount: "50",
    days: "30",
};

const GOOGLE_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">' +
    '<path fill="#4285F4" d="M23.49 12.27c0-.82-.07-1.64-.21-2.44H12v4.62h6.45a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.8z"/>' +
    '<path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.11A12 12 0 0 0 12 24z"/>' +
    '<path fill="#FBBC05" d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58V6.6H1.28a12 12 0 0 0 0 10.8l4-3.11z"/>' +
    '<path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.11C6.23 6.87 8.88 4.76 12 4.76z"/>' +
    "</svg>";

async function getFreeTrialKey() {
    try {
        const freeKey = await validateApiKey("Free");
        if (freeKey) return freeKey;
    } catch (err) {
        console.warn("Could not load Free trial key from apikeytoken.json:", err);
    }
    return { ...DEFAULT_FREE_TRIAL_KEY };
}

async function initApp() {
    loadGoogleServices();

    // Render the player layout immediately
    await import("./layout.js");

    const myVideo = document.getElementById("myvideo");
    if (myVideo) {
        myVideo.style.backgroundImage = "url('img/welcome1.jpg')";
    }

    const { startMediaSession } = await import("./main.js");

    // 1. Check active Firebase Auth session (Google)
    try {
        const fbUser = await getCurrentFirebaseUser();
        if (fbUser) {
            const sessionKey = buildFirebaseSession(fbUser);
            await launchAuthenticatedApp(sessionKey, startMediaSession);
            syncProfileInBackground(fbUser, sessionKey, startMediaSession);
            return;
        }
    } catch (err) {
        console.error("Error restoring Firebase session:", err);
    }

    // 2. Check remembered API token session
    const savedToken = localStorage.getItem(AUTH_STORAGE_KEY);
    if (savedToken && savedToken !== "Free") {
        try {
            const key = await validateApiKey(savedToken);
            if (key) {
                await launchAuthenticatedApp(
                    { ...key, premiumToken: key.token, authType: "api_key" },
                    startMediaSession
                );
                return;
            }
        } catch (err) {
            console.error("Error validating saved API key:", err);
        }
        localStorage.removeItem(AUTH_STORAGE_KEY);
    }

    // 3. Automatically activate Free trial for first-time / guest visitors (no login modal)
    const freeKey = await getFreeTrialKey();
    trackEvent("login", { method: "auto_free_trial" });
    await launchAuthenticatedApp({ ...freeKey, authType: "free_trial" }, startMediaSession);
}

function syncProfileInBackground(fbUser, initialKey, startMediaSession, options = {}) {
    window.__k13ActiveUid = fbUser.uid;
    window.__k13TokenUpgraded = false;
    syncFirebaseUserProfile(fbUser, options)
        .then(async (syncedKey) => {
            if (window.__k13ActiveUid !== fbUser.uid || window.__k13TokenUpgraded) {
                return;
            }
            const daysEl = document.getElementById("preinfoDaysLeft");
            if (daysEl && Number.isFinite(syncedKey.daysLeft)) {
                daysEl.textContent = "Days left: " + syncedKey.daysLeft;
            }
            setAnalyticsUser(syncedKey);
            const changedLimit = syncedKey.chnlcount !== initialKey.chnlcount;
            const changedPlan = syncedKey.plan !== initialKey.plan;
            const changedToken = (syncedKey.premiumToken || null) !== (initialKey.premiumToken || null);
            const changedDays = syncedKey.daysLeft !== initialKey.daysLeft;
            if (changedLimit || changedPlan || changedToken) {
                await launchAuthenticatedApp(syncedKey, startMediaSession);
            } else if (changedDays && daysEl && Number.isFinite(syncedKey.daysLeft)) {
                daysEl.textContent = "Days left: " + syncedKey.daysLeft;
            }
        })
        .catch((err) => {
            console.warn("Background Firestore sync skipped:", err.message || err);
        });
}

function renderActivateControl(infoDiv, key, startMediaSession) {
    const activateWrap = document.createElement("div");
    activateWrap.className = "preinfo-activate-wrap";

    const activateTrigger = document.createElement("button");
    activateTrigger.type = "button";
    activateTrigger.id = "preinfoActivateTrigger";
    activateTrigger.className = "preinfo-token-btn preinfo-activate-trigger";
    activateTrigger.textContent = "Activate";

    const formCollapse = document.createElement("div");
    formCollapse.className = "preinfo-token-collapse";

    const formInner = document.createElement("div");
    formInner.className = "preinfo-token-collapse-inner";

    const formHeading = document.createElement("p");
    formHeading.className = "preinfo-token-heading";
    formHeading.textContent = "Activate premium using API key";

    const tokenForm = document.createElement("form");
    tokenForm.id = "preinfoTokenForm";
    tokenForm.className = "preinfo-token-form";

    const tokenInput = document.createElement("input");
    tokenInput.type = "text";
    tokenInput.id = "preinfoTokenInput";
    tokenInput.className = "preinfo-token-input";
    tokenInput.placeholder = "Enter API key...";
    tokenInput.autocomplete = "off";

    const tokenBtn = document.createElement("button");
    tokenBtn.type = "submit";
    tokenBtn.id = "preinfoTokenBtn";
    tokenBtn.className = "preinfo-token-btn";
    tokenBtn.textContent = "Apply";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "preinfo-token-cancel";
    cancelBtn.setAttribute("aria-label", "Cancel");
    cancelBtn.textContent = "×";

    const tokenErr = document.createElement("p");
    tokenErr.id = "preinfoTokenError";
    tokenErr.className = "preinfo-token-error";

    tokenForm.appendChild(tokenInput);
    tokenForm.appendChild(tokenBtn);
    tokenForm.appendChild(cancelBtn);
    formInner.appendChild(formHeading);
    formInner.appendChild(tokenForm);
    formInner.appendChild(tokenErr);
    formCollapse.appendChild(formInner);

    activateWrap.appendChild(activateTrigger);
    activateWrap.appendChild(formCollapse);
    infoDiv.appendChild(activateWrap);

    activateTrigger.addEventListener("click", () => {
        activateWrap.classList.add("is-expanded");
        setTimeout(() => tokenInput.focus(), 180);
    });

    cancelBtn.addEventListener("click", () => {
        tokenErr.textContent = "";
        tokenInput.value = "";
        activateWrap.classList.remove("is-expanded");
        activateTrigger.focus();
    });

    tokenForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const token = tokenInput.value.trim();
        if (!token) {
            tokenErr.textContent = "Enter a token.";
            tokenInput.focus();
            return;
        }

        tokenErr.textContent = "";
        tokenBtn.disabled = true;

        try {
            const matchedKey = await validateApiKey(token);
            if (!matchedKey) {
                tokenErr.textContent = "Invalid token.";
                tokenInput.select();
                return;
            }

            if (key.authType === "firebase" || key.authType === "google") {
                let saved = null;
                if (key.uid) {
                    try {
                        saved = await savePremiumKeyFirebase(key.uid, matchedKey);
                    } catch (syncErr) {
                        console.warn("Could not sync API key to Firestore:", syncErr.message || syncErr);
                    }
                }

                const parsedDays = parseInt(matchedKey.days, 10);
                const fallbackDays = Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : null;
                const providerLabel =
                    key.provider === "google.com"
                        ? "Google"
                        : key.provider === "phone"
                            ? "Phone"
                            : "Email";

                const upgradedKey = {
                    ...key,
                    premiumToken: (saved && saved.premiumToken) || matchedKey.token,
                    plan: (saved && saved.plan) || matchedKey.name || "Premium",
                    days: saved ? saved.days : fallbackDays,
                    daysLeft: saved ? saved.daysLeft : fallbackDays,
                    status: matchedKey.status || "online",
                    chnlcount: saved ? saved.chnlcount : (matchedKey.chnlcount || ""),
                    message: "Signed in with " + providerLabel + " (" + ((saved && saved.plan) || matchedKey.name || "Premium") + ")",
                };

                trackEvent("token_activate", { plan: upgradedKey.plan });
                await launchAuthenticatedApp(upgradedKey, startMediaSession);
            } else {
                // Guest / local API key activation
                localStorage.setItem(AUTH_STORAGE_KEY, matchedKey.token);
                trackEvent("token_activate", { plan: matchedKey.name || "api_key" });
                await launchAuthenticatedApp(
                    { ...matchedKey, premiumToken: matchedKey.token, authType: "api_key" },
                    startMediaSession
                );
            }
        } catch (err) {
            console.error("Error activating token:", err);
            tokenErr.textContent = "Error validating token.";
        } finally {
            tokenBtn.disabled = false;
        }
    });
}

function renderGoogleSignInButton(infoDiv, startMediaSession) {
    const googleWrap = document.createElement("div");
    googleWrap.className = "preinfo-google-wrap";

    const googleBtn = document.createElement("button");
    googleBtn.type = "button";
    googleBtn.id = "googleSignInBtn";
    googleBtn.className = "preinfo-google-btn";
    googleBtn.innerHTML = GOOGLE_ICON_SVG + "<span>Sign in with Google</span>";

    const googleErr = document.createElement("p");
    googleErr.className = "preinfo-token-error";

    googleWrap.appendChild(googleBtn);
    googleWrap.appendChild(googleErr);
    infoDiv.appendChild(googleWrap);

    googleBtn.addEventListener("click", async () => {
        googleErr.textContent = "";
        googleBtn.disabled = true;
        try {
            const user = await signInWithGoogleFirebase(true);
            localStorage.removeItem(AUTH_STORAGE_KEY);
            localStorage.removeItem(GOOGLE_USER_STORAGE_KEY);
            const sessionKey = buildFirebaseSession(user);
            trackEvent("login", { method: "google" });
            await launchAuthenticatedApp(sessionKey, startMediaSession);
            syncProfileInBackground(user, sessionKey, startMediaSession, { isInteractiveLogin: true });
        } catch (err) {
            console.error("Google sign-in error:", err);
            googleErr.textContent = formatAuthError(err);
            googleBtn.disabled = false;
        }
    });
}

async function launchAuthenticatedApp(key, startMediaSession) {
    if (key.premiumToken) {
        window.__k13TokenUpgraded = true;
    }
    setAnalyticsUser(key);
    const parsedLimit = parseInt(key.chnlcount, 10);
    window.__k13ChannelLimit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : null;

    const infoDiv = document.getElementById("preinfo");
    if (infoDiv) {
        const limitText = window.__k13ChannelLimit ? String(window.__k13ChannelLimit) : "All";
        const isFirebaseUser = key.authType === "firebase" || key.authType === "google";
        const hasActiveKey = Boolean(key.premiumToken);

        infoDiv.innerHTML = "";

        const msgEl = document.createElement("p");
        msgEl.textContent = key.message || "Authentication successful";
        infoDiv.appendChild(msgEl);

        const hrEl = document.createElement("hr");
        infoDiv.appendChild(hrEl);

        if (key.picture) {
            const avatarEl = document.createElement("img");
            avatarEl.className = "preinfo-avatar";
            avatarEl.src = key.picture;
            avatarEl.alt = key.name || "User avatar";
            avatarEl.referrerPolicy = "no-referrer";
            infoDiv.appendChild(avatarEl);
        }

        const userEl = document.createElement("p");
        const statusDot = document.createElement("b");
        statusDot.className = key.status || "online";
        userEl.appendChild(statusDot);
        userEl.appendChild(document.createTextNode(key.name || "user"));
        infoDiv.appendChild(userEl);

        if (key.email && key.email !== key.name) {
            const emailEl = document.createElement("p");
            emailEl.className = "preinfo-email";
            emailEl.textContent = key.email;
            infoDiv.appendChild(emailEl);
        }

        const countEl = document.createElement("p");
        countEl.id = "preinfoChnlCount";
        countEl.textContent = "Channels: " + limitText;
        infoDiv.appendChild(countEl);

        if (Number.isFinite(key.daysLeft)) {
            const daysEl = document.createElement("p");
            daysEl.id = "preinfoDaysLeft";
            daysEl.textContent = "Days left: " + key.daysLeft;
            infoDiv.appendChild(daysEl);
        }

        if (!isFirebaseUser) {
            renderGoogleSignInButton(infoDiv, startMediaSession);
        }

        if (hasActiveKey) {
            const keyBadge = document.createElement("p");
            keyBadge.id = "preinfoActiveKey";
            keyBadge.className = "preinfo-active-key";
            keyBadge.textContent = "API Key: " + key.premiumToken;
            infoDiv.appendChild(keyBadge);

            const deleteKeyBtn = document.createElement("button");
            deleteKeyBtn.type = "button";
            deleteKeyBtn.id = "deleteKeyBtn";
            deleteKeyBtn.className = "preinfo-delete-key-btn";
            deleteKeyBtn.textContent = "Delete key";

            const deleteErr = document.createElement("p");
            deleteErr.id = "preinfoTokenError";
            deleteErr.className = "preinfo-token-error";

            infoDiv.appendChild(deleteKeyBtn);
            infoDiv.appendChild(deleteErr);

            deleteKeyBtn.addEventListener("click", async () => {
                deleteErr.textContent = "";
                deleteKeyBtn.disabled = true;
                deleteKeyBtn.textContent = "Removing...";
                try {
                    if (isFirebaseUser) {
                        const reverted = await deletePremiumKeyFirebase(key.uid);
                        window.__k13TokenUpgraded = false;
                        const providerLabel =
                            key.provider === "google.com"
                                ? "Google"
                                : key.provider === "phone"
                                    ? "Phone"
                                    : "Email";
                        const revertedPlan = (reverted && reverted.plan) || "Free trial";
                        const revertedKey = {
                            ...key,
                            premiumToken: null,
                            plan: revertedPlan,
                            days: (reverted && reverted.days) ?? 30,
                            daysLeft: (reverted && reverted.daysLeft) ?? 30,
                            chnlcount: (reverted && reverted.chnlcount) ?? "50",
                            status: "online",
                            message: "Signed in with " + providerLabel + " (" + revertedPlan + ")",
                        };
                        trackEvent("token_delete", { previous_plan: key.plan });
                        await launchAuthenticatedApp(revertedKey, startMediaSession);
                    } else {
                        localStorage.removeItem(AUTH_STORAGE_KEY);
                        trackEvent("token_delete", { previous_plan: key.name || "api_key" });
                        const freeKey = await getFreeTrialKey();
                        await launchAuthenticatedApp({ ...freeKey, authType: "free_trial" }, startMediaSession);
                    }
                } catch (err) {
                    console.error("Error deleting API key:", err);
                    deleteErr.textContent = "Failed to delete key.";
                    deleteKeyBtn.disabled = false;
                    deleteKeyBtn.textContent = "Delete key";
                }
            });
        } else {
            renderActivateControl(infoDiv, key, startMediaSession);
        }

        if (isFirebaseUser) {
            const logoutBtn = document.createElement("button");
            logoutBtn.type = "button";
            logoutBtn.id = "logoutBtn";
            logoutBtn.className = "preinfo-logout-btn";
            logoutBtn.textContent = "Logout / Clear Remember me";
            logoutBtn.addEventListener("click", async () => {
                localStorage.removeItem(AUTH_STORAGE_KEY);
                localStorage.removeItem(GOOGLE_USER_STORAGE_KEY);
                clearAnalyticsUser();
                trackEvent("logout");
                try {
                    await signOutFirebase();
                } catch (err) {
                    console.error("Error signing out:", err);
                }
                location.reload();
            });
            infoDiv.appendChild(logoutBtn);
        }
    }

    await startMediaSession();
    if (!window.__k13ModulesLoaded) {
        window.__k13ModulesLoaded = true;
        await Promise.all([
            import("./viderrors.js"),
            import("./searchbtn.js"),
            import("./vidui.js"),
        ]);
        console.log("Modules loaded successfully.");
    }
}

initApp();
