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

const resolveWebpThumb = (resolvedPath, options = {}) => {
  if (!resolvedPath || typeof resolvedPath !== 'string') return resolvedPath;
  if (options.thumb && resolvedPath.startsWith('/uploads/webp/') && !resolvedPath.startsWith('/uploads/webp/thumb/')) {
    return resolvedPath.replace('/uploads/webp/', '/uploads/webp/thumb/');
  }
  return resolvedPath;
};

export const getImageUrl = (path, options = {}) => {
  if (!path || path === 'razorpay_online') return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return optimizeCloudinaryUrl(path, options);
  }
  
  // 1. Direct map match (/uploads/... or path)
  if (cloudinaryMap[path]) {
    const mapped = cloudinaryMap[path];
    return mapped.startsWith('/') ? resolveWebpThumb(mapped, options) : optimizeCloudinaryUrl(mapped, options);
  }
  
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (cloudinaryMap[cleanPath]) {
    const mapped = cloudinaryMap[cleanPath];
    return mapped.startsWith('/') ? resolveWebpThumb(mapped, options) : optimizeCloudinaryUrl(mapped, options);
  }
  
  const baseName = path.split('/').pop();
  if (baseName && cloudinaryMap[baseName]) {
    const mapped = cloudinaryMap[baseName];
    return mapped.startsWith('/') ? resolveWebpThumb(mapped, options) : optimizeCloudinaryUrl(mapped, options);
  }

  // 2. Serve pre-optimized WebP directly from frontend origin
  if (cleanPath.startsWith('/uploads/webp/')) {
    return resolveWebpThumb(cleanPath, options);
  }

  // Fallback to API URL
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000';
  return `${apiBase}${cleanPath}`;
};

export default getImageUrl;
