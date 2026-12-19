const Product = require('../models/Product');
const { isCloudinaryConfigured } = require('../config/cloudinary');

const optimizeCloudinaryUrl = (url) => {
  if (!url || typeof url !== 'string') return url;
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) return url;
  if (url.includes('f_auto') || url.includes('q_auto')) return url;
  return url.replace('/image/upload/', '/image/upload/f_auto,q_auto/');
};

// Helper to get image paths from req.files
const getImagesPaths = (req) => {
  if (req.files && req.files.length > 0) {
    return req.files.map(file => {
      if (isCloudinaryConfigured) {
        return optimizeCloudinaryUrl(file.path);
      } else {
        return `/uploads/${file.filename}`;
      }
    });
  }
  return [];
};

const compactProductDescription = (desc = '') => {
  if (!desc || typeof desc !== 'string') return '';
  const trimmed = desc.trim();
  if (trimmed.length <= 260) return trimmed;
  const head = trimmed.slice(0, 240).trim();
  const ingMatch = trimmed.match(/Ingredients:\s*([^\n]+)/i);
  if (ingMatch && !head.toLowerCase().includes('ingredients:')) {
    return `${head}... | Ingredients: ${ingMatch[1].trim()}`;
  }
  return `${head}...`;
};

// @desc    Get all products (with search, category, sorting, and pagination filters)
// @route   GET /api/products
// @access  Public
exports.getProducts = async (req, res, next) => {
  try {
    const { category, search, sort, limit, page, summary } = req.query;
    const isSummary = summary === 'true' || summary === '1';
    let query = {};

    // Category filter
    if (category && category !== 'All') {
      query.category = category;
    }

    // Search filter
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    let productsQuery = Product.find(query);
    if (isSummary) {
      productsQuery = productsQuery.select('name category pricing originalPrice stock images rating numReviews createdAt description');
    }
    productsQuery = productsQuery.lean();

    // Sorting
    if (sort) {
      if (sort === 'price-low') {
        productsQuery = productsQuery.sort({ pricing: 1 });
      } else if (sort === 'price-high') {
        productsQuery = productsQuery.sort({ pricing: -1 });
      } else if (sort === 'newest') {
        productsQuery = productsQuery.sort({ createdAt: -1 });
      }
    } else {
      productsQuery = productsQuery.sort({ createdAt: -1 }); // Default to newest
    }

    // Pagination / Limit support for bandwidth optimization
    const parsedLimit = parseInt(limit, 10);
    const parsedPage = parseInt(page, 10) || 1;
    if (parsedLimit > 0) {
      productsQuery = productsQuery.skip((parsedPage - 1) * parsedLimit).limit(parsedLimit);
    }

    let products = await productsQuery;
    if (isSummary) {
      products = products.map((p) => ({
        ...p,
        images: Array.isArray(p.images) && p.images.length > 0 ? [p.images[0]] : [],
        description: compactProductDescription(p.description),
      }));
    }

    res.json({ success: true, count: products.length, data: products });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single product
// @route   GET /api/products/:id
// @access  Public
exports.getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    res.json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all unique product categories
// @route   GET /api/products/categories
// @access  Public
exports.getCategories = async (req, res, next) => {
  try {
    const categories = await Product.distinct('category');
    res.json({ success: true, data: categories.filter(Boolean) });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a product
// @route   POST /api/products
// @access  Private/Admin
exports.createProduct = async (req, res, next) => {
  try {
    const { name, description, pricing, category, stock, video, videoUrl } = req.body;

    const images = getImagesPaths(req);
    if (req.body.images) {
      let parsed = [];
      try {
        parsed = typeof req.body.images === 'string' ? JSON.parse(req.body.images) : req.body.images;
      } catch (e) {
        parsed = Array.isArray(req.body.images) ? req.body.images : [req.body.images];
      }
      if (Array.isArray(parsed)) {
        images.push(...parsed.filter(Boolean));
      } else if (parsed) {
        images.push(parsed);
      }
    }

    const product = await Product.create({
      name,
      description,
      pricing,
      category: (category || '').trim(),
      stock: stock || 0,
      images,
      video: (video || videoUrl || '').trim()
    });

    res.status(201).json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a product
// @route   PUT /api/products/:id
// @access  Private/Admin
exports.updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const { name, description, pricing, category, stock, video, videoUrl, existingImages } = req.body;

    product.name = name || product.name;
    product.description = description || product.description;
    product.pricing = pricing !== undefined ? pricing : product.pricing;
    if (category) {
      product.category = category.trim();
    }
    product.stock = stock !== undefined ? stock : product.stock;

    if (video !== undefined || videoUrl !== undefined) {
      product.video = (video !== undefined ? video : (videoUrl || '')).trim();
    }

    const newUploadedFiles = getImagesPaths(req);

    if (existingImages !== undefined || newUploadedFiles.length > 0 || req.body.images !== undefined) {
      let finalImages = [];

      if (existingImages) {
        let parsedExisting = [];
        try {
          parsedExisting = typeof existingImages === 'string' ? JSON.parse(existingImages) : existingImages;
        } catch (e) {
          parsedExisting = Array.isArray(existingImages) ? existingImages : [existingImages];
        }
        if (Array.isArray(parsedExisting)) {
          finalImages.push(...parsedExisting.filter(Boolean));
        } else if (parsedExisting) {
          finalImages.push(parsedExisting);
        }
      }

      if (newUploadedFiles.length > 0) {
        finalImages.push(...newUploadedFiles);
      }

      if (req.body.images) {
        let parsedBodyImgs = [];
        try {
          parsedBodyImgs = typeof req.body.images === 'string' ? JSON.parse(req.body.images) : req.body.images;
        } catch (e) {
          parsedBodyImgs = Array.isArray(req.body.images) ? req.body.images : [req.body.images];
        }
        if (Array.isArray(parsedBodyImgs)) {
          finalImages.push(...parsedBodyImgs.filter(Boolean));
        } else if (parsedBodyImgs) {
          finalImages.push(parsedBodyImgs);
        }
      }

      product.images = finalImages;
    }

    const updatedProduct = await product.save();
    res.json({ success: true, data: updatedProduct });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a product
// @route   DELETE /api/products/:id
// @access  Private/Admin
exports.deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    await product.deleteOne();
    res.json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a product review
// @route   POST /api/products/:id/reviews
// @access  Private
exports.createProductReview = async (req, res, next) => {
  try {
    const { rating, comment } = req.body;

    if (!rating || !comment) {
      return res.status(400).json({ success: false, message: 'Please provide a rating and a comment' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Check if user already reviewed the product
    const alreadyReviewed = product.reviews.find(
      (r) => r.user.toString() === req.user._id.toString()
    );

    if (alreadyReviewed) {
      return res.status(400).json({ success: false, message: 'You have already reviewed this product' });
    }

    const review = {
      name: req.user.name,
      rating: Number(rating),
      comment,
      user: req.user._id
    };

    product.reviews.push(review);
    await product.save();

    res.status(201).json({ success: true, message: 'Review added successfully', data: product });
  } catch (error) {
    next(error);
  }
};
