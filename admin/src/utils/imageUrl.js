import cloudinaryMap from '../data/cloudinaryMap.json';

export const optimizeCloudinaryUrl = (url, options = {}) => {
  if (!url || typeof url !== 'string') return url;
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return url;
  }
  if (url.includes('/image/upload/f_auto,q_auto,w_1200,c_limit/')) {
    return url;
  }
  if (url.includes('/image/upload/f_auto,q_auto/')) {
    return url.replace('/image/upload/f_auto,q_auto/', '/image/upload/f_auto,q_auto,w_1200,c_limit/');
  }
  if (url.includes('/image/upload/f_auto') || url.includes('/image/upload/q_auto') || url.includes('f_auto,q_auto')) {
    return url;
  }
  const transform = options.transform || 'f_auto,q_auto,w_1200,c_limit';
  return url.replace('/image/upload/', `/image/upload/${transform}/`);
};

export const getImageUrl = (path, options = {}) => {
  if (!path || path === 'razorpay_online') return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return optimizeCloudinaryUrl(path, options);
  }
  
  // 1. Direct Cloudinary map match (/uploads/... or path)
  if (cloudinaryMap[path]) {
    return optimizeCloudinaryUrl(cloudinaryMap[path], options);
  }
  
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (cloudinaryMap[cleanPath]) {
    return optimizeCloudinaryUrl(cloudinaryMap[cleanPath], options);
  }
  
  const baseName = path.split('/').pop();
  if (baseName && cloudinaryMap[baseName]) {
    return optimizeCloudinaryUrl(cloudinaryMap[baseName], options);
  }

  // Fallback to API URL
  const apiBase = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  return apiBase ? `${apiBase.replace(/\/$/, '')}${cleanPath}` : cleanPath;
};

export default getImageUrl;
