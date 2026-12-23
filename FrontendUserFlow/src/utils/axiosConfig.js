// // /src/utils/axiosConfig.js
// import axios from 'axios';


// axios.defaults.withCredentials = true;

// const API_BASE = import.meta.env.VITE_API_BASE_URL;
// const isDevelopment = import.meta.env.DEV;

// // ✅ FIX: Centralized public paths — no auth redirects on these routes
// // Must stay in sync with UserContext PUBLIC_ROUTES
// const PUBLIC_PATHS = [
//   '/login',
//   '/signup',
//   '/signupac',
//   '/signup-otp',
//   '/role-section',    // ← new users land here after signup
//   '/forgot-password',
//   '/auth-callback',   // ← Auth0 handshake page
// ];

// const isPublicPath = (path) =>
//   PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + '/'));

// // Create axios instance
// const api = axios.create({
//   baseURL: import.meta.env.VITE_API_BASE_URL,
//   withCredentials: true,  // required for HttpOnly cookies
//   headers: {
//     'Content-Type': 'application/json',
//   },
// });

// // Store current refresh promise to prevent multiple simultaneous refresh attempts
// let refreshPromise = null;

// // ---------------- Request Interceptor ----------------
// api.interceptors.request.use(
//   (config) => {
//     if (isDevelopment) {
//       console.log(`🌐 ${config.method?.toUpperCase()} ${config.url}`);
//     }

//     // Add cache-busting timestamp for GET requests (except auth endpoints)
//     if (config.method === 'get' && !config.url.includes('/auth/')) {
//       config.params = {
//         ...config.params,
//         _t: Date.now(),
//       };
//     }

//     return config;
//   },
//   (error) => {
//     console.error('❌ Request error:', error);
//     return Promise.reject(error);
//   }
// );

// // ---------------- Response Interceptor ----------------
// api.interceptors.response.use(
//   (response) => {
//     if (isDevelopment) {
//       console.log(`✅ ${response.status} ${response.config.url}`);
//     }
//     return response;
//   },
//   async (error) => {
//     const originalRequest = error.config;

//     // ✅ FIX: Consolidated skip list — no retry/refresh for these endpoints
//     const skipRetryUrls = [
//       '/auth/login',
//       '/auth/signup',
//       '/auth/refresh',
//       '/auth/check-email',
//       '/auth/check-phone',
//       '/auth/session-handshake',  // Auth0 handshake — never retry
//       '/verification/',
//     ];

//     if (skipRetryUrls.some((url) => originalRequest.url.includes(url))) {
//       return Promise.reject(error);
//     }

//     if (isDevelopment) {
//       console.error(`❌ ${error.response?.status || 'Network'} Error:`, {
//         url: originalRequest.url,
//         status: error.response?.status,
//       });
//     }

//     // Handle 401 errors — attempt token refresh once
//     if (error.response?.status === 401 && !originalRequest._retry) {
//       originalRequest._retry = true;

//       // ✅ FIX: Don't attempt refresh if currently on a public page
//       // Prevents the 401 → refresh → 401 → /login redirect loop
//       // that happened after signup landing on /role-section or /auth-callback
//       const currentPath = window.location.pathname;
//       if (isPublicPath(currentPath)) {
//         return Promise.reject(error);
//       }

//       if (isDevelopment) {
//         console.log('🔑 Access token expired, attempting refresh...');
//       }

//       try {
//         if (!refreshPromise) {
//        refreshPromise = api.post('/auth/refresh-token', {});   
//         }

//         await refreshPromise;
//         refreshPromise = null;

//         if (isDevelopment) {
//           console.log('✅ Token refreshed successfully');
//         }

//         return api(originalRequest);

//       } catch (refreshError) {
//         refreshPromise = null;

//         if (isDevelopment) {
//           console.error('❌ Token refresh failed');
//         }

//         localStorage.removeItem('rememberedUsername');

//         // ✅ FIX: Only redirect to /login from protected pages
//         const pathAfterFail = window.location.pathname;
//         if (!isPublicPath(pathAfterFail)) {
//           window.location.href = '/login';
//         }

//         return Promise.reject(refreshError);
//       }
//     }

//     return Promise.reject(error);
//   }
// );

// // ---------------- Session Monitor ----------------
// export const startSessionMonitor = () => {
//   if (isDevelopment) {
//     console.log('🔄 Starting session monitor...');
//   }

//   const monitorInterval = setInterval(async () => {
//     const currentPath = window.location.pathname;

//     // ✅ FIX: Use isPublicPath for consistent check (covers /auth-callback etc.)
//     if (isPublicPath(currentPath) || currentPath === '/') {
//       return;
//     }

//     try {
//       await api.get('/auth/health');
//     } catch (error) {
//       if (error.response?.status === 401) {
//         localStorage.removeItem('rememberedUsername');
//         if (!isPublicPath(window.location.pathname)) {
//           window.location.href = '/login';
//         }
//       }
//     }
//   }, 2 * 60 * 1000);

//   return monitorInterval;
// };

// // ---------------- Multi-tab Logout Sync ----------------
// window.addEventListener('storage', (event) => {
//   if (event.key === 'rememberedUsername' && !event.newValue) {
//     const currentPath = window.location.pathname;
//     if (!isPublicPath(currentPath)) {
//       window.location.href = '/login';
//     }
//   }
// });

// export default api;


// src/utils/axiosConfig.js
import axios from 'axios';

// Get the API URL from environment variables or use default
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Important: sends cookies with requests
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - Add IWF User token to requests
api.interceptors.request.use(
  (config) => {
    // ✅ Add IWF User token to Authorization header
    const token = localStorage.getItem('iwf_user_access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Don't try to refresh for auth endpoints
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url.includes("/auth/login") &&
      !originalRequest.url.includes("/auth/logout") &&
      !originalRequest.url.includes("/auth/refresh-token")
    ) {
      originalRequest._retry = true;

      try {
        // ✅ Use IWF User refresh token endpoint
        const refreshToken = localStorage.getItem('iwf_user_refresh_token');
        
        // ✅ If no refresh token in localStorage, try to get from cookie
        if (!refreshToken) {
          // The refresh token might be in HttpOnly cookie, so just call the endpoint
          const response = await api.post("/auth/refresh-token", {});
          
          // ✅ Store new access token if returned
          if (response.data.access_token) {
            localStorage.setItem('iwf_user_access_token', response.data.access_token);
          }
          
          // ✅ Update Authorization header and retry
          originalRequest.headers.Authorization = `Bearer ${response.data.access_token}`;
          return api(originalRequest);
        }
        
        const response = await api.post("/auth/refresh-token", {
          refresh_token: refreshToken
        });
        
        // ✅ Store new access token
        if (response.data.access_token) {
          localStorage.setItem('iwf_user_access_token', response.data.access_token);
        }
        
        // ✅ Update Authorization header and retry
        originalRequest.headers.Authorization = `Bearer ${response.data.access_token}`;
        return api(originalRequest);
        
      } catch (refreshError) {
        console.error("Refresh token failed:", refreshError);
        
        if ("BroadcastChannel" in window) {
          const bc = new BroadcastChannel("iwf_user_auth_channel");
          bc.postMessage({ type: "LOGOUT" });
          bc.close();
        }
        localStorage.setItem("iwf_user_logout_event", Date.now().toString());

        // ✅ Targeted session cleanup on refresh failure, preserving Remember Me preferences
        localStorage.removeItem('iwf_user_access_token');
        localStorage.removeItem('iwf_user_refresh_token');
        localStorage.removeItem('user');
        localStorage.removeItem('rememberedUsername');
        localStorage.removeItem('userStatus');
        localStorage.removeItem('userPreferencesOwner');
        localStorage.removeItem('iwf_user_last_activity');
        sessionStorage.clear();
        
        // ✅ Clear all cookies
        const cookies = document.cookie.split(";");
        for (let i = 0; i < cookies.length; i++) {
          const cookie = cookies[i];
          const eqPos = cookie.indexOf("=");
          const name = eqPos > -1 ? cookie.substr(0, eqPos).trim() : cookie.trim();
          
          if (name) {
            document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
            document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=" + window.location.hostname;
            document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=localhost";
          }
        }
        
        // ✅ Specifically target IWF User auth cookies
        ['iwf_user_access_token', 'iwf_user_refresh_token', 'access_token', 'refresh_token', 'token', 'session'].forEach(name => {
          document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
          document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=" + window.location.hostname;
          document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=localhost";
        });

        // Redirect to login
        window.location.replace("/login");
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;

// Preferences synchronization

export const defaults = {
  language: "English", timezone: "Asia/Kolkata", dateFormat: "DD/MM/YYYY",
  timeFormat: "12h", theme: "light", soundEnabled: true, fontSize: "medium",
  emailNotifications: true,
};
const fields = {
  language: "language", timezone: "timezone", dateFormat: "date_format",
  timeFormat: "time_format", theme: "theme", soundEnabled: "sound_enabled",
  fontSize: "font_size", emailNotifications: "email_notifications",
};
let generation = 0;
let preferenceRequest = 0;
let saving = false;

function userId() {
  const user = JSON.parse(localStorage.getItem("user") || "null");
  if (!user?.id) throw new Error("Please sign in to load or save preferences.");
  return user.id;
}

// Only restore preferences saved for the currently signed-in user.
export function getSavedPreferences() {
  try {
    const id = userId();
    if (localStorage.getItem("userPreferencesOwner") !== String(id)) return null;
    const saved = JSON.parse(localStorage.getItem("userPreferences"));
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return null;
    return { ...defaults, ...saved };
  } catch {
    return null;
  }
}

function normalize(data) {
  return Object.fromEntries(Object.entries(fields).map(([key, field]) => [
    key, key === "fontSize"
      ? (data[field] ?? defaults[key]).toLowerCase()
      : data[field] ?? defaults[key],
  ]));
}

function publish(preferences, id) {
  const encoded = JSON.stringify(preferences);
  const changed = localStorage.getItem("userPreferences") !== encoded
    || localStorage.getItem("userPreferencesOwner") !== String(id);
  localStorage.setItem("userPreferences", encoded);
  localStorage.setItem("userPreferencesOwner", String(id));
  if (changed) {
    localStorage.setItem("theme", preferences.theme);
    document.documentElement.classList.toggle("dark", preferences.theme === "dark");
    window.dispatchEvent(new CustomEvent("preferencesChanged", { detail: preferences }));
    window.dispatchEvent(new Event("languageChanged"));
  }
  return preferences;
}

export async function fetchPreferences() {
  const id = userId();
  const requestGeneration = generation;
  if (saving) return null;
  const request = ++preferenceRequest;
  const { data } = await api.get('/users/' + id + '/preferences', {
    params: { _t: Date.now() },
    timeout: 10000,
  });
  if (request !== preferenceRequest || requestGeneration !== generation || saving || userId() !== id) return null;
  return publish(normalize(data), id);
}

export async function savePreferences(changes) {
  if (saving) throw new Error("Preferences are already being saved.");
  const id = userId();
  saving = true;
  generation += 1;
  try {
    const payload = Object.fromEntries(Object.entries(changes).map(([key, value]) => [
      fields[key], value,
    ]));
    const { data } = await api.put('/users/' + id + '/preferences', payload);
    if (userId() !== id) throw new Error("Your session changed. Please reload Preferences.");
    return publish(normalize(data.preferences), id);
  } finally {
    generation += 1;
    saving = false;
  }
}

export function startPreferenceSync() {
  let stopped = false;
  let pending = false;
  const refresh = async () => {
    if (stopped || pending || document.visibilityState === "hidden") return;
    pending = true;
    try {
      await fetchPreferences();
    } catch {
      // The form shows load errors; background sync retries on the next tick.
    } finally {
      pending = false;
    }
  };
  void refresh();
  const timer = window.setInterval(refresh, 5000);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    stopped = true;
    window.clearInterval(timer);
    window.removeEventListener("focus", refresh);
    document.removeEventListener("visibilitychange", refresh);
  };
}
