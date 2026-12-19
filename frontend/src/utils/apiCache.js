import axios from 'axios';

const responseCache = new Map();
const inFlightRequests = new Map();

const buildCacheKey = (url, params = {}) => {
  const keys = Object.keys(params || {})
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort();
  if (keys.length === 0) return url;
  const query = keys.map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`).join('&');
  return `${url}?${query}`;
};

export const peekCache = (url, params = {}) => {
  const key = buildCacheKey(url, params);
  const cached = responseCache.get(key);
  if (!cached) return null;
  return cached.data;
};

/**
 * Deduplicated, TTL-cached GET wrapper around axios.
 * Prevents redundant API calls across page navigation and simultaneous mounts.
 */
export const cachedGet = async (url, { params = {}, ttlMs = 180000 } = {}) => {
  const key = buildCacheKey(url, params);
  const now = Date.now();
  const cached = responseCache.get(key);

  if (cached && cached.expiresAt > now) {
    return { data: cached.data };
  }

  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key);
  }

  const reqPromise = axios
    .get(url, { params })
    .then((res) => {
      if (res?.data && res.data.success !== false) {
        responseCache.set(key, {
          data: res.data,
          expiresAt: Date.now() + ttlMs,
        });
      }
      return res;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, reqPromise);
  return reqPromise;
};

export const invalidateApiCache = (prefix = '') => {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
    }
  }
};

export default cachedGet;
