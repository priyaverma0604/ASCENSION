import cloudinaryMap from '../data/cloudinaryMap.json';

export const optimizeCloudinaryUrl = (url, options = {}) => {
  if (!url || typeof url !== 'string') return url;
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return url;
  }
  const transform = options.thumb ? 'f_auto,q_auto,w_500,c_limit' : (options.transform || 'f_auto,q_auto,w_1200,c_limit');
  if (url.includes('/image/upload/f_auto') || url.includes('/image/upload/q_auto')) {
    return url.replace(/\/image\/upload\/[^/]+\//, `/image/upload/${transform}/`);
  }
  return url.replace('/image/upload/', `/image/upload/${transform}/`);
};

const resolveAdminLocalPath = (resolvedPath, options = {}) => {
  let finalPath = resolvedPath;
  if (options.thumb && finalPath.startsWith('/uploads/webp/') && !finalPath.startsWith('/uploads/webp/thumb/')) {
    finalPath = finalPath.replace('/uploads/webp/', '/uploads/webp/thumb/');
  }
  const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  if (!isLocal && finalPath.startsWith('/uploads/webp/')) {
    return `https://ascension.ind.in${finalPath}`;
  }
  const apiBase = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  return apiBase ? `${apiBase.replace(/\/$/, '')}${finalPath}` : finalPath;
};

export const getImageUrl = (path, options = {}) => {
  if (!path || path === 'razorpay_online') return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return optimizeCloudinaryUrl(path, options);
  }
  
  // 1. Direct map match (/uploads/... or path)
  if (cloudinaryMap[path]) {
    const mapped = cloudinaryMap[path];
    return mapped.startsWith('/') ? resolveAdminLocalPath(mapped, options) : optimizeCloudinaryUrl(mapped, options);
  }
  
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (cloudinaryMap[cleanPath]) {
    const mapped = cloudinaryMap[cleanPath];
    return mapped.startsWith('/') ? resolveAdminLocalPath(mapped, options) : optimizeCloudinaryUrl(mapped, options);
  }
  
  const baseName = path.split('/').pop();
  if (baseName && cloudinaryMap[baseName]) {
    const mapped = cloudinaryMap[baseName];
    return mapped.startsWith('/') ? resolveAdminLocalPath(mapped, options) : optimizeCloudinaryUrl(mapped, options);
  }

  if (cleanPath.startsWith('/uploads/webp/')) {
    return resolveAdminLocalPath(cleanPath, options);
  }

  // Fallback to API URL
  const apiBase = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  return apiBase ? `${apiBase.replace(/\/$/, '')}${cleanPath}` : cleanPath;
};

export default getImageUrl;
