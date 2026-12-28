import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

/**
 * Central configuration for Google Cloud OAuth, Google Analytics 4, and Firebase.
 * Project: IPTV-01012027 (iptv-01012027 / 922578088341)
 */
export const GOOGLE_CLOUD_CONFIG = {
    projectId: "iptv-01012027",
    oauthClientId: "922578088341-juk19g0gefr7qua22lnubrqatkjl7s52.apps.googleusercontent.com",
};

// Keep historical GA4 Measurement ID (G-QS1SK8MHZR) on iptv-01012027 so past reports continue uninterrupted.
export const GA4_CONFIG = {
    propertyName: "iptv-01012027",
    measurementId: "G-QS1SK8MHZR",
    gtmId: "GTM-W98STVB",
};

export const FIREBASE_CONFIG = {
    apiKey: "AIzaSyB4ya3dSyUtuMkbbprqFwjLSSfjoFoiDFE",
    authDomain: "iptv-01012027.firebaseapp.com",
    projectId: "iptv-01012027",
    storageBucket: "iptv-01012027.firebasestorage.app",
    messagingSenderId: "922578088341",
    appId: "1:922578088341:web:1a26c6aec6cdfd3a23869c",
    measurementId: "G-QS1SK8MHZR",
};

let servicesInitialized = false;
let firebaseApp = null;
let firebaseAnalytics = null;
let firebaseAuth = null;
let firebaseDb = null;

function injectScript(src, { async = true, defer = false } = {}) {
    if (document.querySelector(`script[src="${src}"]`)) {
        return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = async;
    script.defer = defer;
    document.head.appendChild(script);
}

/**
 * Initialize Firebase (App, Auth, Firestore, Analytics) and historical GA4 tag.
 * Safe to call multiple times; runs once.
 */
export function loadGoogleServices() {
    if (servicesInitialized) {
        return { firebaseApp, firebaseAuth, firebaseDb, firebaseAnalytics };
    }
    servicesInitialized = true;

    // 1. Historical Google Analytics 4 Google Tag (iptv-01012027 / G-QS1SK8MHZR)
    if (GA4_CONFIG.measurementId) {
        window.dataLayer = window.dataLayer || [];
        window.gtag = window.gtag || function gtag() {
            window.dataLayer.push(arguments);
        };
        injectScript(`https://www.googletagmanager.com/gtm.js?id=${GA4_CONFIG.measurementId}`, { async: true });
        window.gtag("js", new Date());
        window.gtag("config", GA4_CONFIG.measurementId);
    }

    // 2. Firebase App, Auth & Firestore (GA4 tracking uses single stream G-QS1SK8MHZR above)
    try {
        firebaseApp = initializeApp(FIREBASE_CONFIG);
        firebaseAuth = getAuth(firebaseApp);
        firebaseDb = getFirestore(firebaseApp);
        firebaseAnalytics = null;
    } catch (err) {
        console.error("Failed to initialize Firebase:", err);
    }

    return { firebaseApp, firebaseAuth, firebaseDb, firebaseAnalytics };
}

/**
 * Send a custom non-PII event to Google Analytics 4.
 * @param {string} eventName
 * @param {object} params
 */
export function trackEvent(eventName, params = {}) {
    if (typeof window.gtag === "function") {
        window.gtag("event", eventName, params);
    }
}

/**
 * Set GA4 user_id (opaque Firebase UID only) and strictly non-PII user properties.
 * Never pass email, name, phoneNumber, photoURL, or googleUid to Google Analytics.
 */
export function setAnalyticsUser(session = {}) {
    if (typeof window.gtag !== "function") return;

    if (session.uid) {
        window.gtag("config", GA4_CONFIG.measurementId, {
            user_id: String(session.uid),
        });
    }

    const parsedLimit = parseInt(session.chnlcount, 10);
    const channelLimit = Number.isFinite(parsedLimit) && parsedLimit > 0
        ? String(parsedLimit)
        : "all";

    const userProps = {
        plan: session.plan || (session.name === "Free trial" ? "Free trial" : "API key"),
        auth_provider: session.provider || (session.authType === "firebase" ? "firebase" : "api_key"),
        channel_limit: channelLimit,
    };

    if (Number.isFinite(session.daysLeft)) {
        userProps.days_left = String(session.daysLeft);
    }
    if (typeof session.emailVerified === "boolean") {
        userProps.email_verified = String(session.emailVerified);
    }
    if (typeof session.isNewUser === "boolean") {
        userProps.is_new_user = String(session.isNewUser);
    }
    if (session.locale) {
        userProps.user_locale = String(session.locale).slice(0, 32);
    }
    if (Number.isInteger(session.loginCount) && session.loginCount > 0) {
        userProps.login_count = String(session.loginCount);
    }

    window.gtag("set", "user_properties", userProps);
}

/**
 * Clear GA4 user_id when the user logs out.
 */
export function clearAnalyticsUser() {
    if (typeof window.gtag !== "function") return;
    window.gtag("config", GA4_CONFIG.measurementId, { user_id: null });
}

export function getFirebaseApp() {
    if (!servicesInitialized) loadGoogleServices();
    return firebaseApp;
}

export function getFirebaseAuth() {
    if (!servicesInitialized) loadGoogleServices();
    return firebaseAuth;
}

export function getFirebaseDb() {
    if (!servicesInitialized) loadGoogleServices();
    return firebaseDb;
}

export function getFirebaseAnalytics() {
    if (!servicesInitialized) loadGoogleServices();
    return firebaseAnalytics;
}
