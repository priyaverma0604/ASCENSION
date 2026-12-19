const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const compression = require('compression');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

// Load environment variables
dotenv.config({ override: true });

// Connect to Database
connectDB();

const { apiCacheMiddleware } = require('./middleware/apiCache');

// Initialize Express App
const app = express();
app.disable('x-powered-by');

// High-performance gzip/deflate response compression (drastically cuts HTTP bandwidth)
app.use(compression({
  threshold: 512, // Compress responses > 512B
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  }
}));

// Middleware
app.use(cors());
app.use(express.json({
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: true }));

// Morgan logger for requests
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Cloudinary CDN Redirect for /uploads:
// Offload all image traffic from Render directly to Cloudinary edge CDN
const cloudinaryMapPath = path.join(__dirname, 'scripts/cloudinary_url_map.json');
let cloudinaryUrlMap = {};
if (fs.existsSync(cloudinaryMapPath)) {
  try {
    cloudinaryUrlMap = JSON.parse(fs.readFileSync(cloudinaryMapPath, 'utf8'));
  } catch (e) {}
}

const optimizeCloudinaryUrl = (url) => {
  if (!url || typeof url !== 'string') return url;
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) return url;
  if (url.includes('/image/upload/f_auto') || url.includes('/image/upload/q_auto') || url.includes('f_auto,q_auto')) return url;
  return url.replace('/image/upload/', '/image/upload/f_auto,q_auto/');
};

const resolveMappedUploadTarget = (target) => {
  if (!target || typeof target !== 'string') return target;
  if (target.startsWith('/uploads/webp/')) {
    return `https://ascension.ind.in${target}`;
  }
  return optimizeCloudinaryUrl(target);
};

app.use('/uploads', (req, res, next) => {
  const cleanPath = `/uploads${req.path}`;
  if (cloudinaryUrlMap[cleanPath]) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.redirect(301, resolveMappedUploadTarget(cloudinaryUrlMap[cleanPath]));
  }
  const baseName = req.path.split('/').pop();
  if (baseName && cloudinaryUrlMap[baseName]) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.redirect(301, resolveMappedUploadTarget(cloudinaryUrlMap[baseName]));
  }
  next();
});

// Serve local uploads folder with aggressive browser caching & ETags (30 days fallback)
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  maxAge: '30d',
  etag: true,
  lastModified: true,
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
  }
}));

// Public API HTTP cache & mutation invalidation (3 min browser + memory cache)
app.use(apiCacheMiddleware(180));

// Mount API Routers
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/services', require('./routes/serviceRoutes'));
app.use('/api/programs', require('./routes/programRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/workshops', require('./routes/workshopRoutes'));
app.use('/api/retreats', require('./routes/retreatRoutes'));
app.use('/api/donations', require('./routes/donationRoutes'));
app.use('/api/community', require('./routes/communityRoutes'));
app.use('/api/testimonials', require('./routes/testimonialRoutes'));
app.use('/api/contacts', require('./routes/contactRoutes'));
app.use('/api/webinars', require('./routes/webinarRoutes'));
app.use('/api/webhooks', require('./routes/webhookRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/analytics', require('./routes/analyticsRoutes'));

// Basic health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Ascension by Sonali API is running smoothly.' });
});

// Serve frontend build in production if available with long-term asset caching
const frontendDist = path.join(__dirname, '../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist, {
    maxAge: '1y',
    etag: true,
    lastModified: true,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    }
  }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      return next();
    }
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// Global Error Handler Middleware
app.use(errorHandler);

// Set Port and Start Server
const PORT = process.env.PORT || 5000;
const { startWebinarReminderCron, startMetaAdsSyncCron } = require('./services/cronService');
app.listen(PORT, () => {
  console.log(`Server running in development mode on port ${PORT}`);
  startWebinarReminderCron();
  startMetaAdsSyncCron();
});
