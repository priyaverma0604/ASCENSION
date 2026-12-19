/**
 * Lightweight in-memory HTTP response cache + Browser Cache-Control headers
 * for public read-only catalog endpoints. Automatically invalidates matching
 * resource prefixes on any mutating request (POST/PUT/PATCH/DELETE).
 */

const cacheStore = new Map();
const MAX_CACHE_ENTRIES = 250;

const PUBLIC_CACHEABLE_PREFIXES = [
  '/api/products',
  '/api/services',
  '/api/programs',
  '/api/testimonials',
  '/api/workshops',
  '/api/webinars',
  '/api/retreats',
];

const getResourcePrefix = (urlPath = '') => {
  const clean = urlPath.split('?')[0];
  return PUBLIC_CACHEABLE_PREFIXES.find((prefix) => clean === prefix || clean.startsWith(`${prefix}/`)) || null;
};

const invalidatePrefix = (prefix) => {
  if (!prefix) return;
  for (const key of cacheStore.keys()) {
    if (key.startsWith(prefix)) {
      cacheStore.delete(key);
    }
  }
};

const clearAllCache = () => {
  cacheStore.clear();
};

const apiCacheMiddleware = (ttlSeconds = 120) => (req, res, next) => {
  const resourcePrefix = getResourcePrefix(req.originalUrl || req.path || '');

  // Invalidate cache on any mutation touching a cacheable resource (skip analytics/auth/orders etc.)
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    if (resourcePrefix) {
      res.on('finish', () => {
        if (res.statusCode < 400) {
          invalidatePrefix(resourcePrefix);
        }
      });
    }
    return next();
  }

  // Only cache public unauthenticated GET catalog reads
  if (!resourcePrefix || req.headers.authorization) {
    return next();
  }

  const cacheKey = req.originalUrl;
  const now = Date.now();
  const cached = cacheStore.get(cacheKey);

  if (cached && cached.expiresAt > now) {
    res.setHeader('Cache-Control', `public, max-age=${ttlSeconds}, stale-while-revalidate=${ttlSeconds * 3}`);
    res.setHeader('X-Cache', 'HIT');
    return res.status(200).json(cached.body);
  }

  if (cached) {
    cacheStore.delete(cacheKey);
  }

  // Set browser/CDN cache header for public catalog responses
  res.setHeader('Cache-Control', `public, max-age=${ttlSeconds}, stale-while-revalidate=${ttlSeconds * 3}`);
  res.setHeader('X-Cache', 'MISS');

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 200 && body && body.success !== false) {
      if (cacheStore.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = cacheStore.keys().next().value;
        if (oldestKey) cacheStore.delete(oldestKey);
      }
      cacheStore.set(cacheKey, {
        body,
        expiresAt: Date.now() + ttlSeconds * 1000,
      });
    }
    return originalJson(body);
  };

  next();
};

module.exports = {
  apiCacheMiddleware,
  invalidatePrefix,
  clearAllCache,
};
