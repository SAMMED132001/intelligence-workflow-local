import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-IWF-Panel': 'admin',
  },
});

// Remove credentials left by older versions. Authentication uses HttpOnly cookies.
for (const key of ['iwf_admin_access_token', 'iwf_admin_refresh_token', 'access_token', 'refresh_token', 'token']) {
  localStorage.removeItem(key);
  sessionStorage.removeItem(key);
}

let refreshPromise = null;
let sessionRedirectStarted = false;
const redirectToLoginForExpiredSession = () => {
  if (sessionRedirectStarted) return;
  sessionRedirectStarted = true;
  localStorage.removeItem('user');
  if (!window.location.pathname.endsWith('/login')) {
    sessionStorage.setItem('iwf_session_message', 'Your session has expired. Please sign in again.');
    window.location.replace('/admin/login?reason=session-expired');
  }
};

api.interceptors.response.use(
  (response) => {
    const url = response.config.url;
    if (url?.startsWith('/admin/auth/login') && response.data?.user) {
      sessionRedirectStarted = false;
      localStorage.setItem('iwf_admin_last_activity', String(Date.now()));
    }
    if (url === '/admin/settings' || url === '/admin/settings/security') {
      const hours = Number(response.data?.security?.sessionTimeout ??
        response.data?.settings?.sessionTimeout ?? response.data?.sessionTimeout);
      if (Number.isInteger(hours) && hours >= 1 && hours <= 24) {
        localStorage.setItem('iwf_admin_session_timeout_hours', String(hours));
        window.dispatchEvent(new CustomEvent('admin-session-timeout-changed', { detail: hours }));
      }
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config || {};
    const requestUrl = originalRequest.url || '';
    if (error.response?.status !== 401 || requestUrl.includes('/admin/auth/login') ||
        requestUrl.includes('/admin/auth/refresh-token')) return Promise.reject(error);
    if (originalRequest._retry) {
      redirectToLoginForExpiredSession();
      return Promise.reject(error);
    }
    originalRequest._retry = true;
    try {
      if (!refreshPromise) {
        refreshPromise = api.post('/admin/auth/refresh-token').finally(() => {
          refreshPromise = null;
        });
      }
      await refreshPromise;
    } catch (refreshError) {
      // Network and server failures do not establish that the session expired.
      if ([401, 403].includes(refreshError.response?.status)) {
        redirectToLoginForExpiredSession();
      }
      return Promise.reject(refreshError);
    }
    // The browser sends the refreshed access cookie on the retry.
    return api(originalRequest);
  }
);

export default api;
