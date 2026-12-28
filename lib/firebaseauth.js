import {
    GoogleAuthProvider,
    RecaptchaVerifier,
    browserLocalPersistence,
    browserSessionPersistence,
    createUserWithEmailAndPassword,
    getAdditionalUserInfo,
    onAuthStateChanged,
    setPersistence,
    signInWithEmailAndPassword,
    signInWithPhoneNumber,
    signInWithPopup,
    signOut,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
    addDoc,
    collection,
    doc,
    getDoc,
    increment,
    serverTimestamp,
    setDoc,
    updateDoc,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getFirebaseAuth, getFirebaseDb } from "./googleconfig.js";

const DEFAULT_TRIAL_DAYS = 30;
const DEFAULT_TRIAL_CHANNELS = 50;
const MS_PER_DAY = 1000 * 60 * 60 * 24;
const FIRESTORE_SYNC_TIMEOUT_MS = 4000;

function withTimeout(promise, ms, label) {
    let timer;
    return Promise.race([
        promise.finally(() => clearTimeout(timer)),
        new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
        }),
    ]);
}

let recaptchaVerifier = null;
let phoneConfirmation = null;
let lastGoogleExtraProfile = null;

/**
 * Apply Firebase Auth persistence based on the "Remember me" checkbox.
 * @param {boolean} rememberMe
 */
export async function applyAuthPersistence(rememberMe) {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
}

/**
 * Extract basic (no-extra-scope) Google profile fields from a Firebase UserCredential.
 */
function extractGoogleExtraProfile(result) {
    const info = getAdditionalUserInfo(result);
    const profile = (info && info.profile) || {};
    return {
        givenName: clampString(profile.given_name, 100),
        familyName: clampString(profile.family_name, 100),
        locale: clampString(profile.locale, 32),
        hostedDomain: clampString(profile.hd, 254),
        isNewUser: Boolean(info && info.isNewUser),
    };
}

/**
 * Sign in with Google using Firebase Auth popup.
 */
export async function signInWithGoogleFirebase(rememberMe = false) {
    const auth = getFirebaseAuth();
    await applyAuthPersistence(rememberMe);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const result = await signInWithPopup(auth, provider);
    lastGoogleExtraProfile = extractGoogleExtraProfile(result);
    return result.user;
}

/**
 * Sign in with Email & Password.
 */
export async function signInWithEmailFirebase(email, password, rememberMe = false) {
    const auth = getFirebaseAuth();
    await applyAuthPersistence(rememberMe);
    const result = await signInWithEmailAndPassword(auth, email, password);
    return result.user;
}

/**
 * Register a new account with Email & Password.
 */
export async function signUpWithEmailFirebase(email, password, rememberMe = false) {
    const auth = getFirebaseAuth();
    await applyAuthPersistence(rememberMe);
    const result = await createUserWithEmailAndPassword(auth, email, password);
    return result.user;
}

/**
 * Send an SMS OTP code using invisible reCAPTCHA.
 * @param {string} phoneNumber E.164 format, e.g. "+919876543210"
 * @param {string} recaptchaContainerId
 */
export async function sendPhoneOtpFirebase(phoneNumber, recaptchaContainerId = "recaptcha-container") {
    const auth = getFirebaseAuth();
    if (!recaptchaVerifier) {
        recaptchaVerifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
            size: "invisible",
        });
    }
    phoneConfirmation = await signInWithPhoneNumber(auth, phoneNumber, recaptchaVerifier);
    return phoneConfirmation;
}

/**
 * Confirm the 6-digit SMS OTP code.
 * @param {string} code
 * @param {boolean} rememberMe
 */
export async function verifyPhoneOtpFirebase(code, rememberMe = false) {
    if (!phoneConfirmation) {
        throw new Error("Please request an OTP first.");
    }
    await applyAuthPersistence(rememberMe);
    const result = await phoneConfirmation.confirm(code);
    phoneConfirmation = null;
    return result.user;
}

export function resetPhoneRecaptcha() {
    if (recaptchaVerifier) {
        try {
            recaptchaVerifier.clear();
        } catch (_) {
            // Ignore cleanup errors
        }
        recaptchaVerifier = null;
    }
    phoneConfirmation = null;
}

/**
 * Sign out from Firebase Auth.
 */
export async function signOutFirebase() {
    const auth = getFirebaseAuth();
    if (!auth) return;
    resetPhoneRecaptcha();
    await signOut(auth);
}

/**
 * Observe the current Firebase Auth user once on startup.
 * @returns {Promise<import('firebase/auth').User|null>}
 */
export function getCurrentFirebaseUser() {
    const auth = getFirebaseAuth();
    if (!auth) return Promise.resolve(null);
    if (auth.currentUser) return Promise.resolve(auth.currentUser);
    return new Promise((resolve) => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            unsubscribe();
            resolve(user || null);
        });
    });
}

function getProviderId(user) {
    if (user.providerData && user.providerData.length > 0 && user.providerData[0].providerId) {
        return user.providerData[0].providerId;
    }
    if (user.phoneNumber) return "phone";
    if (user.email) return "password";
    return "firebase";
}

function clampString(value, maxLen) {
    if (value === null || value === undefined || value === "") return null;
    return String(value).slice(0, maxLen);
}

function calculateDaysLeft(firstLoginAt, totalDays) {
    if (!Number.isFinite(totalDays) || totalDays <= 0) return null;
    let startMs = Date.now();
    if (firstLoginAt && typeof firstLoginAt.toMillis === "function") {
        startMs = firstLoginAt.toMillis();
    } else if (typeof firstLoginAt === "number") {
        startMs = firstLoginAt;
    }
    const elapsedDays = Math.floor(Math.max(0, Date.now() - startMs) / MS_PER_DAY);
    return Math.max(0, totalDays - elapsedDays);
}

/**
 * Build a normalized session object immediately from a Firebase Auth user (no network wait).
 */
export function buildFirebaseSession(user, overrides = {}) {
    const providerId = getProviderId(user);
    const displayName =
        clampString(user.displayName, 120) ||
        clampString(user.email, 120) ||
        clampString(user.phoneNumber, 120) ||
        "User";

    const premiumToken = overrides.premiumToken || null;
    const plan = overrides.plan || "Free trial";
    const hasCustomDays = overrides.days === null || Number.isFinite(overrides.days);
    const days = overrides.days === null
        ? null
        : (hasCustomDays ? overrides.days : DEFAULT_TRIAL_DAYS);
    const hasCustomChnlcount = overrides.chnlcount === null || Number.isFinite(overrides.chnlcount);
    const chnlcount = overrides.chnlcount === null
        ? 0
        : (hasCustomChnlcount ? overrides.chnlcount : DEFAULT_TRIAL_CHANNELS);
    const firstLoginAt = overrides.firstLoginAt || Date.now();
    const daysLeft = days === null ? null : calculateDaysLeft(firstLoginAt, days);
    const providerLabel =
        providerId === "google.com"
            ? "Google"
            : providerId === "phone"
                ? "Phone"
                : "Email";

    return {
        uid: user.uid,
        name: displayName,
        email: user.email || "",
        phoneNumber: user.phoneNumber || "",
        picture: user.photoURL || "",
        provider: providerId,
        emailVerified: Boolean(user.emailVerified),
        locale: overrides.locale || null,
        isNewUser: typeof overrides.isNewUser === "boolean" ? overrides.isNewUser : null,
        loginCount: Number.isInteger(overrides.loginCount) ? overrides.loginCount : null,
        token: `firebase:${user.uid}`,
        premiumToken,
        status: "online",
        plan,
        days,
        daysLeft,
        chnlcount: chnlcount > 0 ? String(chnlcount) : "",
        message: `Signed in with ${providerLabel} (${plan})`,
        authType: "firebase",
    };
}

function getGoogleProviderUid(user) {
    if (user.providerData && Array.isArray(user.providerData)) {
        const googleEntry = user.providerData.find((p) => p && p.providerId === "google.com");
        if (googleEntry && googleEntry.uid) {
            return clampString(googleEntry.uid, 128);
        }
    }
    return null;
}

/**
 * Append a timestamped audit entry to `users/{uid}/history` (best-effort, never blocks UI).
 */
async function logUserHistoryEvent(uid, event, { detail = null, plan = null, token = null, chnlcount = null, days = null } = {}) {
    const db = getFirebaseDb();
    if (!db || !uid) return;
    try {
        const entry = {
            uid,
            event,
            timestamp: serverTimestamp(),
            detail: clampString(detail, 120),
            plan: clampString(plan, 50),
            token: clampString(token, 64),
            chnlcount: Number.isInteger(chnlcount) && chnlcount >= 0 ? chnlcount : null,
            days: Number.isInteger(days) && days >= 0 ? days : null,
        };
        await withTimeout(
            addDoc(collection(db, "users", uid, "history"), entry),
            FIRESTORE_SYNC_TIMEOUT_MS,
            "Firestore history log"
        );
    } catch (err) {
        console.warn("Firestore history log skipped:", err.message || err);
    }
}

/**
 * Create or update the authenticated user's profile in Cloud Firestore (`users/{uid}`).
 * Returns the normalized session object used by #preinfo and main.js.
 */
export async function syncFirebaseUserProfile(user, { isInteractiveLogin = false } = {}) {
    const db = getFirebaseDb();
    const providerId = getProviderId(user);
    const displayName =
        clampString(user.displayName, 120) ||
        clampString(user.email, 120) ||
        clampString(user.phoneNumber, 120) ||
        "User";

    const extra = isInteractiveLogin && lastGoogleExtraProfile ? lastGoogleExtraProfile : null;
    if (isInteractiveLogin) {
        lastGoogleExtraProfile = null;
    }

    const googleUid = getGoogleProviderUid(user);
    const emailVerified = Boolean(user.emailVerified);
    const authCreationTime = clampString(user.metadata && user.metadata.creationTime, 64);
    const authLastSignInTime = clampString(user.metadata && user.metadata.lastSignInTime, 64);

    let plan = "Free trial";
    let days = DEFAULT_TRIAL_DAYS;
    let chnlcount = DEFAULT_TRIAL_CHANNELS;
    let firstLoginAt = Date.now();
    let premiumToken = null;
    let locale = extra ? extra.locale : null;
    let isNewUser = extra ? extra.isNewUser : null;
    let loginCount = null;

    if (db) {
        try {
            const userRef = doc(db, "users", user.uid);
            const snap = await withTimeout(
                getDoc(userRef),
                FIRESTORE_SYNC_TIMEOUT_MS,
                "Firestore read"
            );

            if (!snap.exists()) {
                const newDoc = {
                    uid: user.uid,
                    name: displayName,
                    email: clampString(user.email, 254),
                    phoneNumber: clampString(user.phoneNumber, 30),
                    photoURL: clampString(user.photoURL, 500),
                    provider: clampString(providerId, 50) || "firebase",
                    givenName: extra ? extra.givenName : null,
                    familyName: extra ? extra.familyName : null,
                    emailVerified,
                    googleUid,
                    locale: extra ? extra.locale : null,
                    hostedDomain: extra ? extra.hostedDomain : null,
                    authCreationTime,
                    authLastSignInTime,
                    isNewUser: extra ? extra.isNewUser : true,
                    loginCount: 1,
                    plan: "Free trial",
                    days: DEFAULT_TRIAL_DAYS,
                    chnlcount: DEFAULT_TRIAL_CHANNELS,
                    firstLoginAt: serverTimestamp(),
                    lastLoginAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                };
                await withTimeout(
                    setDoc(userRef, newDoc),
                    FIRESTORE_SYNC_TIMEOUT_MS,
                    "Firestore write"
                );
                await logUserHistoryEvent(user.uid, "signup", {
                    detail: `${providerId} (Free trial)`,
                    plan: "Free trial",
                    chnlcount: DEFAULT_TRIAL_CHANNELS,
                    days: DEFAULT_TRIAL_DAYS,
                });
                firstLoginAt = Date.now();
                isNewUser = newDoc.isNewUser;
                loginCount = 1;
            } else {
                const data = snap.data();
                if (typeof data.premiumToken === "string" && data.premiumToken.trim()) {
                    premiumToken = data.premiumToken.trim();
                    plan = data.premiumPlan || "Premium";
                    days = Number.isInteger(data.premiumDays) ? data.premiumDays : null;
                    chnlcount = Number.isInteger(data.premiumChnlcount) ? data.premiumChnlcount : 0;
                    firstLoginAt = data.premiumActivatedAt || Date.now();
                } else {
                    premiumToken = null;
                    plan = data.plan || "Free trial";
                    days = Number.isFinite(data.days) ? data.days : DEFAULT_TRIAL_DAYS;
                    chnlcount = Number.isFinite(data.chnlcount) ? data.chnlcount : DEFAULT_TRIAL_CHANNELS;
                    firstLoginAt = data.firstLoginAt || Date.now();
                }
                locale = (extra && extra.locale) || data.locale || null;
                if (typeof data.isNewUser === "boolean") {
                    isNewUser = data.isNewUser;
                }
                loginCount = Number.isInteger(data.loginCount) ? data.loginCount : null;

                const updates = {
                    name: displayName,
                    email: clampString(user.email, 254),
                    phoneNumber: clampString(user.phoneNumber, 30),
                    photoURL: clampString(user.photoURL, 500),
                    provider: clampString(providerId, 50) || "firebase",
                    emailVerified,
                    googleUid,
                    authCreationTime,
                    authLastSignInTime,
                    lastLoginAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                };

                // Only overwrite Google profile fields when fresh data is available from popup sign-in
                if (extra) {
                    if (extra.givenName !== null) updates.givenName = extra.givenName;
                    if (extra.familyName !== null) updates.familyName = extra.familyName;
                    if (extra.locale !== null) updates.locale = extra.locale;
                    if (extra.hostedDomain !== null) updates.hostedDomain = extra.hostedDomain;
                }

                // Increment loginCount only on interactive sign-in (initializes to 1 for older docs)
                if (isInteractiveLogin) {
                    if (Number.isInteger(data.loginCount)) {
                        updates.loginCount = increment(1);
                        loginCount = data.loginCount + 1;
                    } else {
                        updates.loginCount = 1;
                        loginCount = 1;
                    }
                }

                await withTimeout(
                    updateDoc(userRef, updates),
                    FIRESTORE_SYNC_TIMEOUT_MS,
                    "Firestore update"
                );
                if (isInteractiveLogin) {
                    await logUserHistoryEvent(user.uid, "login", {
                        detail: `${providerId} (${plan})`,
                        plan,
                        token: premiumToken,
                        chnlcount: chnlcount > 0 ? chnlcount : null,
                        days: Number.isInteger(days) ? days : null,
                    });
                }
            }
        } catch (err) {
            // Gracefully fall back to default trial if Firestore isn't provisioned or rules aren't published yet
            console.warn("Firestore profile sync skipped:", err.message || err);
        }
    }

    return buildFirebaseSession(user, {
        premiumToken,
        plan,
        days,
        chnlcount,
        firstLoginAt,
        locale,
        isNewUser,
        loginCount,
    });
}

/**
 * Save an activated API key on the signed-in user's Firestore document so it syncs across devices.
 * Returns normalized premium fields for immediate UI updates.
 */
export async function savePremiumKeyFirebase(uid, matchedKey) {
    const db = getFirebaseDb();
    const parsedDays = parseInt(matchedKey.days, 10);
    const premiumDays = Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : null;
    const parsedChnl = parseInt(matchedKey.chnlcount, 10);
    const premiumChnlcount = Number.isFinite(parsedChnl) && parsedChnl > 0 ? parsedChnl : null;
    const premiumToken = clampString(matchedKey.token, 64);
    const premiumPlan = clampString(matchedKey.name, 50) || "Premium";

    if (db && uid && premiumToken) {
        const userRef = doc(db, "users", uid);
        await withTimeout(
            updateDoc(userRef, {
                premiumToken,
                premiumPlan,
                premiumActivatedAt: serverTimestamp(),
                premiumDays,
                premiumChnlcount,
                lastLoginAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
            FIRESTORE_SYNC_TIMEOUT_MS,
            "Firestore premium key save"
        );
        await logUserHistoryEvent(uid, "token_activate", {
            detail: `Activated ${premiumPlan} (${premiumToken})`,
            plan: premiumPlan,
            token: premiumToken,
            chnlcount: premiumChnlcount,
            days: premiumDays,
        });
    }

    return {
        premiumToken,
        plan: premiumPlan,
        days: premiumDays,
        daysLeft: premiumDays,
        chnlcount: premiumChnlcount ? String(premiumChnlcount) : "",
    };
}

/**
 * Remove the active API key from the signed-in user's Firestore document, reverting to their Free trial.
 */
export async function deletePremiumKeyFirebase(uid) {
    const db = getFirebaseDb();
    if (!db || !uid) return null;

    const userRef = doc(db, "users", uid);
    await withTimeout(
        updateDoc(userRef, {
            premiumToken: null,
            premiumPlan: null,
            premiumActivatedAt: null,
            premiumDays: null,
            premiumChnlcount: null,
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        }),
        FIRESTORE_SYNC_TIMEOUT_MS,
        "Firestore premium key delete"
    );
    await logUserHistoryEvent(uid, "token_delete", {
        detail: "Removed active API key (reverted to Free trial)",
        plan: "Free trial",
    });

    const snap = await withTimeout(
        getDoc(userRef),
        FIRESTORE_SYNC_TIMEOUT_MS,
        "Firestore read"
    );
    if (!snap.exists()) return null;

    const data = snap.data();
    const days = Number.isFinite(data.days) ? data.days : DEFAULT_TRIAL_DAYS;
    const chnlcount = Number.isFinite(data.chnlcount) ? data.chnlcount : DEFAULT_TRIAL_CHANNELS;
    const firstLoginAt = data.firstLoginAt || Date.now();
    return {
        plan: data.plan || "Free trial",
        days,
        daysLeft: calculateDaysLeft(firstLoginAt, days),
        chnlcount: chnlcount > 0 ? String(chnlcount) : "",
    };
}

/**
 * Convert Firebase Auth error codes into friendly messages for the login dialog.
 */
export function formatAuthError(err) {
    const code = (err && err.code) || "";
    switch (code) {
        case "auth/invalid-email":
            return "Please enter a valid email address.";
        case "auth/user-not-found":
        case "auth/wrong-password":
        case "auth/invalid-credential":
            return "Invalid email or password.";
        case "auth/email-already-in-use":
            return "An account with this email already exists.";
        case "auth/weak-password":
            return "Password must be at least 6 characters.";
        case "auth/popup-closed-by-user":
            return "Sign-in popup was closed before completing.";
        case "auth/unauthorized-domain":
            return "Domain not authorized in Firebase Auth settings (add localhost).";
        case "auth/invalid-phone-number":
            return "Enter phone number in international format (e.g. +919876543210).";
        case "auth/invalid-verification-code":
            return "Invalid OTP code.";
        case "auth/operation-not-allowed":
            return "Enable this sign-in provider in Firebase Authentication Console.";
        default:
            return (err && err.message) || "Authentication failed.";
    }
}
