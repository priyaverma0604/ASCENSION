import React, { useState, useEffect, useContext } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Heart, ShoppingBag, Share2, Plus, Minus, ArrowLeft,
  ChevronRight, CheckCircle, AlertCircle, Star, MessageSquare,
  Sparkles, Moon, Sun, Flame, ShieldAlert, Play, Video, Film, Check
} from 'lucide-react';
import axios from 'axios';
import { cachedGet, invalidateApiCache } from '../utils/apiCache';
import { updateDocumentSeo } from '../utils/seo';
import { CartContext } from '../context/CartContext';
import { WishlistContext } from '../context/WishlistContext';
import { AuthContext } from '../context/AuthContext';
import { DIWALI_DUO_CANDLES, getDiwaliCandleInfo } from '../data/diwaliOffers';
import getImageUrl from '../utils/imageUrl';

const getVideoEmbedInfo = (url) => {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // YouTube URLs (standard, short, embed, shorts)
  const ytMatch = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/i);
  if (ytMatch && ytMatch[1]) {
    const videoId = ytMatch[1];
    return {
      type: 'youtube',
      embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`,
      thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      originalUrl: trimmed
    };
  }

  // Vimeo URLs
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/(?:[^\/]*)\/videos\/|album\/(?:\d+)\/video\/|video\/|)(\d+)/i);
  if (vimeoMatch && vimeoMatch[1]) {
    const videoId = vimeoMatch[1];
    return {
      type: 'vimeo',
      embedUrl: `https://player.vimeo.com/video/${videoId}`,
      thumbnail: null,
      originalUrl: trimmed
    };
  }

  // Google Drive video links
  const gdriveMatch = trimmed.match(/(?:drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=))([a-zA-Z0-9_-]+)/i);
  if (gdriveMatch && gdriveMatch[1]) {
    const fileId = gdriveMatch[1];
    return {
      type: 'gdrive',
      embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      thumbnail: null,
      originalUrl: trimmed
    };
  }

  // Direct video files (.mp4, .webm, .ogg, .mov, or Cloudinary /video/upload/)
  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(trimmed) || trimmed.includes('/video/upload/')) {
    return {
      type: 'direct',
      embedUrl: trimmed,
      thumbnail: null,
      originalUrl: trimmed
    };
  }

  // Generic external embed
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return {
      type: 'iframe',
      embedUrl: trimmed,
      thumbnail: null,
      originalUrl: trimmed
    };
  }

  return null;
};

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { addToCart } = useContext(CartContext);
  const { toggleWishlist, isInWishlist } = useContext(WishlistContext);

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState('');
  const [activeMedia, setActiveMedia] = useState('image'); // 'image' or 'video'
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [shareSuccess, setShareSuccess] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);

  // Review states
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState('');

  useEffect(() => {
    fetchProductDetails();
    // Scroll to top on load/change
    window.scrollTo(0, 0);
  }, [id]);

  const fetchProductDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await cachedGet(`/api/products/${id}`, { ttlMs: 180000 });
      if (data.success) {
        setProduct(data.data);
        const prod = data.data;
        const primaryImg = prod.images?.[0] ? getImageUrl(prod.images[0]) : undefined;
        const cleanDesc = (prod.description || '').replace(/\n+/g, ' ').trim().slice(0, 155);
        const priceVal = prod.pricing || (prod.name?.toLowerCase().includes('boat') ? 475 : 375);
        updateDocumentSeo({
          title: `${prod.name} (₹${priceVal}) | Buy Online at Ascension`,
          description: cleanDesc || `Shop ${prod.name} in ${prod.category} from Ascension by Sonali Bhasin Kumar, New Delhi.`,
          canonicalPath: `/product/${prod._id}`,
          image: primaryImg,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: prod.name,
            image: (prod.images || []).map((u) => getImageUrl(u)),
            description: (prod.description || '').replace(/\n+/g, ' ').trim().slice(0, 500),
            category: prod.category,
            brand: { '@type': 'Brand', name: 'Ascension by Sonali' },
            offers: {
              '@type': 'Offer',
              url: `https://ascension.ind.in/product/${prod._id}`,
              priceCurrency: 'INR',
              price: priceVal,
              availability: prod.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
              seller: { '@id': 'https://ascension.ind.in/#organization' },
            },
            ...(prod.numReviews > 0
              ? {
                  aggregateRating: {
                    '@type': 'AggregateRating',
                    ratingValue: prod.rating || 5,
                    reviewCount: prod.numReviews,
                  },
                }
              : {}),
          },
        });
        if (data.data.images && data.data.images.length > 0) {
          setActiveImage(data.data.images[0]);
          setActiveMedia('image');
        } else if (data.data.video) {
          setActiveMedia('video');
        }
        // Fetch related products
        fetchRelatedProducts(data.data.category, data.data._id);
      } else {
        setError('Failed to load product details.');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Product details not found.');
    } finally {
      setLoading(false);
    }
  };

  const fetchRelatedProducts = async (category, currentId) => {
    try {
      const { data } = await cachedGet('/api/products', {
        params: { category, limit: 5, summary: 'true' },
        ttlMs: 300000
      });
      if (data.success) {
        // Filter out current product
        const filtered = data.data.filter(p => p._id !== currentId).slice(0, 4);
        setRelatedProducts(filtered);
      }
    } catch (err) {
      console.error('Error fetching related products:', err.message);
    }
  };

  const parseDescription = (desc) => {
    if (!desc) {
      return {
        tagline: '',
        shortDesc: '',
        benefits: [],
        ingredients: '',
        howToUse: '',
        whenToUse: [],
        ritual: '',
        ascensionWay: '',
        safety: ''
      };
    }
    
    let tagline = '';
    let shortDesc = '';
    let benefits = [];
    let ingredients = '';
    let howToUse = '';
    let whenToUse = [];
    let ritual = '';
    let ascensionWay = '';
    let safety = '';

    let remaining = desc.trim();
    const taglineMatch = remaining.match(/^Tagline:\s*(.*?)(?=\n\n|\n[A-Z]|$)/is);
    if (taglineMatch) {
      tagline = taglineMatch[1].trim();
      remaining = remaining.substring(taglineMatch[0].length).trim();
    }

    const headerRegex = /\n+(?=(?:Why Use|Benefits|Ingredients|How to Use|When to Use It|When to Use|Create Your Ritual|Make It a Ritual|The Ascension Way|Important Information|Important Safety Information|Candle Safety):)/i;
    const sections = remaining.split(headerRegex);

    shortDesc = sections[0].trim();

    sections.slice(1).forEach(section => {
      const trimmed = section.trim();
      if (/^(?:Why Use|Benefits):/i.test(trimmed)) {
        const body = trimmed.replace(/^(?:Why Use|Benefits):\s*/i, '');
        benefits = body
          .split('\n')
          .map(line => line.replace(/^[-•*]\s*/, '').trim())
          .filter(Boolean);
      } else if (/^Ingredients:/i.test(trimmed)) {
        ingredients = trimmed.replace(/^Ingredients:\s*/i, '').trim();
      } else if (/^How to Use:/i.test(trimmed)) {
        howToUse = trimmed.replace(/^How to Use:\s*/i, '').trim();
      } else if (/^(?:When to Use It|When to Use):/i.test(trimmed)) {
        const body = trimmed.replace(/^(?:When to Use It|When to Use):\s*/i, '');
        whenToUse = body
          .split('\n')
          .map(line => line.replace(/^[-•*]\s*/, '').trim())
          .filter(Boolean);
      } else if (/^(?:Create Your Ritual|Make It a Ritual):/i.test(trimmed)) {
        ritual = trimmed.replace(/^(?:Create Your Ritual|Make It a Ritual):\s*/i, '').trim();
      } else if (/^The Ascension Way:/i.test(trimmed)) {
        ascensionWay = trimmed.replace(/^The Ascension Way:\s*/i, '').trim();
      } else if (/^(?:Important Information|Important Safety Information|Candle Safety):/i.test(trimmed)) {
        safety = trimmed.replace(/^(?:Important Information|Important Safety Information|Candle Safety):\s*/i, '').trim();
      }
    });

    return { tagline, shortDesc, benefits, ingredients, howToUse, whenToUse, ritual, ascensionWay, safety };
  };

  const [selectedSize, setSelectedSize] = useState('Small');

  const currentDuoCandle = getDiwaliCandleInfo(product?.name);
  const isDuoEligible = Boolean(currentDuoCandle);
  const [purchaseMode, setPurchaseMode] = useState('duo'); // 'duo' or 'single'
  const [secondCandle, setSecondCandle] = useState(() => {
    return DIWALI_DUO_CANDLES.find(c => !product?.name?.toLowerCase().includes(c.name.toLowerCase())) || DIWALI_DUO_CANDLES[1];
  });

  useEffect(() => {
    if (product?.name) {
      const other = DIWALI_DUO_CANDLES.find(c => !product.name.toLowerCase().includes(c.name.toLowerCase()));
      if (other) setSecondCandle(other);
    }
  }, [product?.name]);

  const isDuoActive = isDuoEligible && purchaseMode === 'duo';
  const isBoatCandle = product?.name && product.name.toLowerCase().includes('boat');
  const isZodiacBracelet = product?.name && product.name.toLowerCase().includes('zodiac');

  const originalPrice = isDuoActive 
    ? 1110 
    : (product?.originalPrice || (isZodiacBracelet ? 1999 : null));

  const currentPrice = isBoatCandle 
    ? (selectedSize === 'Big' ? 725 : 475) 
    : (isDuoActive 
        ? 999 
        : (product?.pricing || (isZodiacBracelet ? 1555 : 375)));

  const hasDiscount = originalPrice && Number(originalPrice) > Number(currentPrice);
  const discountPercent = hasDiscount ? Math.round(((Number(originalPrice) - Number(currentPrice)) / Number(originalPrice)) * 100) : 0;

  const handleQuantityChange = (type) => {
    if (type === 'inc') {
      setQuantity(prev => prev + 1);
    } else {
      setQuantity(prev => (prev > 1 ? prev - 1 : 1));
    }
  };

  const handleAddToCart = () => {
    if (!product) return;
    let itemToAdd;
    if (isBoatCandle) {
      itemToAdd = {
        ...product,
        _id: `${product._id}_${selectedSize.toLowerCase()}`,
        name: `${product.name} (${selectedSize} Size)`,
        pricing: currentPrice,
        selectedSize
      };
    } else if (isDuoActive && currentDuoCandle && secondCandle) {
      itemToAdd = {
        ...product,
        _id: `${product._id}_duo_${secondCandle.id}`,
        name: `Candle Duo: ${currentDuoCandle.name} + ${secondCandle.name}`,
        pricing: 999,
        originalPrice: 1110,
        isDuoOffer: true,
        selectedColors: [
          `${currentDuoCandle.name} (${currentDuoCandle.colorName})`,
          `${secondCandle.name} (${secondCandle.colorName})`
        ]
      };
    } else {
      itemToAdd = {
        ...product,
        pricing: currentPrice
      };
    }

    addToCart(itemToAdd, quantity);
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2000);
  };

  const handleBuyNow = () => {
    if (!product) return;
    let itemToAdd;
    if (isBoatCandle) {
      itemToAdd = {
        ...product,
        _id: `${product._id}_${selectedSize.toLowerCase()}`,
        name: `${product.name} (${selectedSize} Size)`,
        pricing: currentPrice,
        selectedSize
      };
    } else if (isDuoActive && currentDuoCandle && secondCandle) {
      itemToAdd = {
        ...product,
        _id: `${product._id}_duo_${secondCandle.id}`,
        name: `Candle Duo: ${currentDuoCandle.name} + ${secondCandle.name}`,
        pricing: 999,
        originalPrice: 1110,
        isDuoOffer: true,
        selectedColors: [
          `${currentDuoCandle.name} (${currentDuoCandle.colorName})`,
          `${secondCandle.name} (${secondCandle.colorName})`
        ]
      };
    } else {
      itemToAdd = {
        ...product,
        pricing: currentPrice
      };
    }

    addToCart(itemToAdd, quantity);
    navigate('/shop?tab=cart');
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setShareSuccess(true);
    setTimeout(() => setShareSuccess(false), 2000);
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      alert('Please log in to submit a review.');
      navigate('/login');
      return;
    }
    
    setReviewLoading(true);
    setReviewSuccess('');
    try {
      const { data } = await axios.post(`/api/products/${id}/reviews`, { rating, comment });
      if (data.success) {
        invalidateApiCache(`/api/products/${id}`);
        setReviewSuccess('Review submitted successfully!');
        setComment('');
        // Reload details to show review
        setTimeout(fetchProductDetails, 1500);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit review');
    } finally {
      setReviewLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-cream-light">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-sage"></div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-cream-light gap-4">
        <AlertCircle className="w-12 h-12 text-red-500" />
        <h3 className="font-serif text-lg font-bold text-charcoal-dark">{error || 'Product not found'}</h3>
        <Link to="/shop" className="bg-sage hover:bg-sage-dark text-white text-xs font-semibold py-2 px-6 rounded-xl uppercase tracking-wider transition-all shadow-sm">
          Back to Shop
        </Link>
      </div>
    );
  }

  const { tagline, shortDesc, benefits, ingredients, howToUse, whenToUse, ritual, ascensionWay, safety } = parseDescription(product.description);
  const isOutOfStock = product.stock <= 0;
  const videoInfo = getVideoEmbedInfo(product.video);

  return (
    <div className="min-h-screen py-6 sm:py-10 px-3 sm:px-6 md:px-8 font-sans bg-cream-light">
      <div className="max-w-7xl 2xl:max-w-screen-2xl 3xl:max-w-[1600px] mx-auto flex flex-col gap-6 sm:gap-10">
        
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-widest text-charcoal-light border-b border-cream-dark/30 pb-3 sm:pb-4 overflow-x-auto scrollbar-none whitespace-nowrap">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1 px-2.5 py-1 mr-1 rounded-lg bg-white border border-cream-dark/50 text-charcoal-dark hover:border-gold hover:text-gold transition-colors shrink-0 cursor-pointer"
            title="Go back"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Back</span>
          </button>
          <Link to="/" className="hover:text-gold transition-colors shrink-0">Home</Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <Link to="/shop" className="hover:text-gold transition-colors shrink-0">Shop</Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <Link to={`/shop?category=${encodeURIComponent(product.category)}`} className="hover:text-gold transition-colors shrink-0">{product.category}</Link>
          <ChevronRight className="w-3.5 h-3.5 text-charcoal/30 shrink-0" />
          <span className="text-charcoal-dark truncate max-w-[150px] shrink-0">{product.name}</span>
        </nav>

        {/* Product Details Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-10 items-start">
          
          {/* Left Column: Image Gallery & Video Player */}
          <div className="flex flex-col gap-3 sm:gap-4 lg:sticky lg:top-24">
            
            {/* Duo Preview Switcher Tabs (when Buy 2 Colors is active) */}
            {isDuoActive && secondCandle && (
              <div className="flex items-center justify-between gap-2 p-1.5 rounded-2xl bg-cream/70 border border-cream-dark/50 animate-fade-in">
                <button
                  type="button"
                  onClick={() => {
                    setActiveImage(product.images[0]);
                    setActiveMedia('image');
                  }}
                  className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    activeImage === product.images[0]
                      ? 'bg-white shadow-xs text-charcoal-dark ring-2 ring-gold'
                      : 'text-charcoal-light hover:text-charcoal hover:bg-white/60'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full border border-white shadow-2xs" style={{ backgroundColor: currentDuoCandle?.colorHex }} />
                  <span className="truncate">Color 1: {currentDuoCandle?.name}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveImage(secondCandle.image);
                    setActiveMedia('image');
                  }}
                  className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    activeImage === secondCandle.image
                      ? 'bg-white shadow-xs text-charcoal-dark ring-2 ring-gold'
                      : 'text-charcoal-light hover:text-charcoal hover:bg-white/60'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full border border-white shadow-2xs" style={{ backgroundColor: secondCandle?.colorHex }} />
                  <span className="truncate">Color 2: {secondCandle?.name}</span>
                </button>
              </div>
            )}

            <div className="h-[280px] sm:h-[400px] md:h-[500px] 2xl:h-[580px] bg-[#FAF8F5] rounded-2xl sm:rounded-3xl overflow-hidden shadow-sm border border-cream-dark/40 relative flex items-center justify-center">
              {/* Floating viewing badge when in Duo mode */}
              {isDuoActive && secondCandle && (
                <div className="absolute top-3 left-3 z-10 bg-white/95 backdrop-blur-xs text-charcoal-dark text-[10px] font-bold px-3 py-1 rounded-full shadow-sm flex items-center gap-1.5 border border-cream-dark/50">
                  <span className="w-2.5 h-2.5 rounded-full border border-white shadow-2xs" style={{ backgroundColor: activeImage === secondCandle.image ? secondCandle.colorHex : currentDuoCandle?.colorHex }} />
                  <span>Showing: {activeImage === secondCandle.image ? `${secondCandle.name} (Color 2)` : `${currentDuoCandle?.name} (Color 1)`}</span>
                </div>
              )}
              {activeMedia === 'video' && videoInfo ? (
                <div className="w-full h-full bg-black flex items-center justify-center relative">
                  {videoInfo.type === 'direct' ? (
                    <video 
                      src={getImageUrl(videoInfo.embedUrl)} 
                      controls 
                      autoPlay 
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <iframe 
                      src={videoInfo.embedUrl} 
                      title={`${product.name} Video`} 
                      className="w-full h-full border-0" 
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
                      allowFullScreen 
                    />
                  )}
                  {product.images && product.images.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveMedia('image')}
                      className="absolute top-3 right-3 bg-charcoal/85 hover:bg-charcoal text-white text-[10px] font-bold px-3 py-1.5 rounded-xl backdrop-blur-xs transition-all flex items-center gap-1.5 shadow-md border border-white/20 z-10 cursor-pointer"
                      title="Switch back to photos"
                    >
                      <span>View Photos</span>
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <img 
                    src={activeImage ? getImageUrl(activeImage) : "https://images.unsplash.com/photo-1615627121117-e3278bc8b1db?auto=format&fit=crop&w=800&q=80"} 
                    alt={product.name} 
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "https://images.unsplash.com/photo-1615627121117-e3278bc8b1db?auto=format&fit=crop&w=800&q=80";
                    }}
                    className="w-full h-full object-contain p-2 sm:p-4 transition-all duration-300 drop-shadow-xs"
                  />
                  {videoInfo && (
                    <button
                      type="button"
                      onClick={() => setActiveMedia('video')}
                      className="absolute bottom-3 left-3 bg-charcoal/85 hover:bg-charcoal text-white text-[11px] font-bold px-3.5 py-1.5 rounded-xl backdrop-blur-xs transition-all flex items-center gap-2 shadow-lg border border-gold/40 hover:scale-105 cursor-pointer z-10"
                    >
                      <div className="w-4 h-4 rounded-full bg-gold text-charcoal-dark flex items-center justify-center">
                        <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                      </div>
                      <span>Watch Product Video</span>
                    </button>
                  )}
                </>
              )}
              {isOutOfStock && (
                <div className="absolute inset-0 bg-charcoal/40 backdrop-blur-xs flex items-center justify-center pointer-events-none">
                  <span className="bg-red-500 text-white font-bold uppercase tracking-widest text-xs px-4 py-2 rounded-xl">Out of Stock</span>
                </div>
              )}
            </div>

            {/* Gallery Thumbnails (Images + Video + Duo Candle 2) */}
            {((isDuoActive && secondCandle) || (product.images && product.images.length > 1) || (product.images && product.images.length > 0 && videoInfo) || videoInfo) && (
              <div className="flex gap-2 sm:gap-3 overflow-x-auto pb-2 scrollbar-none items-center">
                {/* Candle 1 Thumbnail */}
                <button 
                  type="button"
                  onClick={() => {
                    setActiveImage(product.images[0]);
                    setActiveMedia('image');
                  }}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer bg-white/90 flex flex-col items-center justify-center p-1 relative ${
                    activeMedia === 'image' && activeImage === product.images[0] ? 'border-gold shadow-sm scale-95 ring-2 ring-gold/40' : 'border-cream-dark/50 opacity-70 hover:opacity-100'
                  }`}
                  title={`Color 1: ${currentDuoCandle?.name || product.name}`}
                >
                  <img src={getImageUrl(product.images[0], { thumb: true })} alt={product.name} className="w-full h-full object-contain" />
                  {isDuoActive && (
                    <span className="absolute bottom-0.5 inset-x-0 bg-charcoal/80 text-white text-[8px] font-bold text-center py-0.2">Color 1</span>
                  )}
                </button>

                {/* Candle 2 Thumbnail (when in Duo mode) */}
                {isDuoActive && secondCandle && (
                  <button 
                    type="button"
                    onClick={() => {
                      setActiveImage(secondCandle.image);
                      setActiveMedia('image');
                    }}
                    className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer bg-white/90 flex flex-col items-center justify-center p-1 relative ${
                      activeMedia === 'image' && activeImage === secondCandle.image ? 'border-gold shadow-sm scale-95 ring-2 ring-gold/40' : 'border-cream-dark/50 opacity-70 hover:opacity-100'
                    }`}
                    title={`Color 2: ${secondCandle.name}`}
                  >
                    <img src={getImageUrl(secondCandle.image, { thumb: true })} alt={secondCandle.name} className="w-full h-full object-contain" />
                    <span className="absolute bottom-0.5 inset-x-0 bg-amber-600 text-white text-[8px] font-bold text-center py-0.2">Color 2</span>
                  </button>
                )}

                {/* Additional Product Images if any (when not in duo mode) */}
                {!isDuoActive && product.images && product.images.slice(1).map((img, idx) => (
                  <button 
                    key={idx}
                    type="button"
                    onClick={() => {
                      setActiveImage(img);
                      setActiveMedia('image');
                    }}
                    className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer bg-white/80 flex items-center justify-center ${
                      activeMedia === 'image' && activeImage === img ? 'border-gold shadow-sm scale-95' : 'border-cream-dark/50 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={getImageUrl(img, { thumb: true })} alt={`${product.name} ${idx+2}`} className="w-full h-full object-contain p-1" />
                  </button>
                ))}

                {videoInfo && (
                  <button
                    type="button"
                    onClick={() => setActiveMedia('video')}
                    className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all flex flex-col items-center justify-center relative cursor-pointer ${
                      activeMedia === 'video'
                        ? 'border-gold ring-2 ring-gold/40 shadow-sm scale-95 bg-charcoal'
                        : 'border-cream-dark/60 bg-cream/80 opacity-80 hover:opacity-100'
                    }`}
                    title="Watch Product Video"
                  >
                    {videoInfo.thumbnail ? (
                      <img src={videoInfo.thumbnail} alt="Product Video Thumbnail" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-linear-to-br from-charcoal-dark to-charcoal flex items-center justify-center">
                        <Video className="w-6 h-6 text-gold" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-charcoal/50 flex flex-col items-center justify-center gap-1">
                      <div className="w-6 h-6 rounded-full bg-gold text-charcoal-dark flex items-center justify-center shadow-md">
                        <Play className="w-3 h-3 fill-current ml-0.5" />
                      </div>
                      <span className="text-[9px] font-bold text-white tracking-widest uppercase drop-shadow">Video</span>
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Info & Details */}
          <div className="flex flex-col text-left gap-5">
            
            <div className="flex flex-col gap-1.5 border-b border-cream-dark/40 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-[10px] uppercase tracking-widest text-sage font-bold font-sans">
                  {product.category}
                </span>
                {tagline && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-gold/15 text-gold-dark rounded-full text-[10px] font-serif font-bold border border-gold/30">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>{tagline}</span>
                  </span>
                )}
              </div>

              <h1 className="font-serif text-2xl md:text-3xl font-bold text-charcoal-dark leading-tight mt-1">
                {product.name}
              </h1>
              
              <div className="flex flex-wrap items-baseline gap-3 mt-2">
                <span className="font-serif text-2xl md:text-3xl font-bold text-gold-dark">
                  ₹{currentPrice}
                </span>
                {hasDiscount && (
                  <>
                    <span className="font-serif text-base md:text-lg text-charcoal-light line-through decoration-red-400">
                      ₹{originalPrice}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                      {discountPercent}% OFF
                    </span>
                  </>
                )}
                
                <span className={`text-[9px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded border ${
                  isOutOfStock 
                    ? 'bg-red-500/10 text-red-600 border-red-500/20' 
                    : 'bg-sage/10 text-sage border-sage/20'
                }`}>
                  {isOutOfStock ? 'Out of Stock' : 'In Stock'}
                </span>
              </div>
            </div>

            {/* Boat Candle Vessel Size Selector */}
            {isBoatCandle && !isOutOfStock && (
              <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-cream/35 border border-cream-dark/50">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold uppercase tracking-wider text-charcoal-dark text-[11px]">Select Size</span>
                  <span className="font-serif text-gold-dark font-medium text-[11px]">
                    {selectedSize === 'Big' ? 'Big Boat Candle (₹725)' : 'Small Boat Candle (₹475)'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedSize('Small')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex flex-col items-center justify-center gap-0.5 ${
                      selectedSize === 'Small'
                        ? 'border-gold bg-gold/15 text-gold-dark shadow-xs'
                        : 'border-cream-dark/60 bg-cream-light text-charcoal hover:border-cream-dark'
                    }`}
                  >
                    <span>Small Size</span>
                    <span className="font-serif text-gold-dark text-[11px]">₹475</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSize('Big')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex flex-col items-center justify-center gap-0.5 ${
                      selectedSize === 'Big'
                        ? 'border-gold bg-gold/15 text-gold-dark shadow-xs'
                        : 'border-cream-dark/60 bg-cream-light text-charcoal hover:border-cream-dark'
                    }`}
                  >
                    <span>Big Size</span>
                    <span className="font-serif text-gold-dark text-[11px]">₹725</span>
                  </button>
                </div>
              </div>
            )}

            {/* Diwali Duo Offer Option (Buy 2 Colors at ₹999) */}
            {isDuoEligible && !isOutOfStock && (
              <div className="flex flex-col gap-3 p-3.5 sm:p-4 rounded-2xl bg-cream/40">
                <div className="flex items-center justify-between">
                  <span className="font-serif text-xs font-bold text-charcoal-dark tracking-wide uppercase">
                    Select Buying Option
                  </span>
                  <span className="text-[10px] font-bold text-gold-dark uppercase tracking-wider flex items-center gap-1">
                    <span>✨</span> Buy 2 at ₹999 Deal
                  </span>
                </div>

                {/* Option 1 & 2 Toggle */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPurchaseMode('single');
                      setActiveImage(product.images[0]);
                      setActiveMedia('image');
                    }}
                    className={`p-3 rounded-xl text-left transition-all flex flex-col justify-between cursor-pointer ${
                      purchaseMode === 'single'
                        ? 'bg-white shadow-xs ring-2 ring-gold/70 text-charcoal-dark'
                        : 'bg-white/60 hover:bg-white text-charcoal-light'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-xs font-bold text-charcoal-dark">
                        Single Candle
                      </span>
                      <span className="font-serif text-xs font-bold text-gold-dark">
                        ₹555
                      </span>
                    </div>
                    <span className="text-[10px] text-charcoal-light mt-1">
                      1x {currentDuoCandle?.name} ({currentDuoCandle?.colorName})
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPurchaseMode('duo');
                      if (secondCandle) {
                        setActiveImage(secondCandle.image);
                        setActiveMedia('image');
                      }
                    }}
                    className={`p-3 rounded-xl text-left transition-all flex flex-col justify-between relative overflow-hidden cursor-pointer ${
                      purchaseMode === 'duo'
                        ? 'bg-gradient-to-br from-amber-50 to-orange-50/80 ring-2 ring-gold shadow-sm text-charcoal-dark'
                        : 'bg-white/60 hover:bg-white text-charcoal-light'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-xs font-bold text-charcoal-dark flex items-center gap-1.5">
                        <span>✨ Buy 2 Colors</span>
                        <span className="bg-gold-dark text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase">
                          Save ₹111
                        </span>
                      </span>
                      <div className="flex items-baseline gap-1">
                        <span className="font-serif text-[10px] text-charcoal-light line-through decoration-red-400">
                          ₹1,110
                        </span>
                        <span className="font-serif text-xs font-bold text-gold-dark">
                          ₹999
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] text-charcoal-light mt-1">
                      Choose any 2 candle colors for ₹999
                    </span>
                  </button>
                </div>

                {/* Color 2 Selector (when Duo is active) */}
                {purchaseMode === 'duo' && (
                  <div className="flex flex-col gap-2.5 pt-2 border-t border-cream-dark/30 animate-fade-in">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-sans text-[11px] font-medium text-charcoal-dark">
                        Color 1: <strong className="font-bold text-gold-dark">{currentDuoCandle?.name}</strong> ({currentDuoCandle?.colorName})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveImage(product.images[0]);
                          setActiveMedia('image');
                        }}
                        className="text-[10px] text-gold-dark hover:underline font-bold"
                      >
                        Preview Color 1
                      </button>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="font-sans text-[11px] font-semibold text-charcoal-dark">
                        Select Second Candle Color (Click to preview):
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {DIWALI_DUO_CANDLES.map((c) => {
                          const isSelected = secondCandle?.id === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSecondCandle(c);
                                setActiveImage(c.image);
                                setActiveMedia('image');
                              }}
                              className={`flex items-center gap-2 p-2 rounded-xl text-left transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-white shadow-xs ring-2 ring-gold text-charcoal-dark'
                                  : 'bg-white/70 hover:bg-white text-charcoal'
                              }`}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0 shadow-2xs border border-white"
                                style={{ backgroundColor: c.colorHex }}
                              />
                              <div className="flex flex-col min-w-0">
                                <span className="text-[11px] font-bold font-serif truncate leading-tight">
                                  {c.name}
                                </span>
                                <span className="text-[9px] text-charcoal-light font-sans truncate">
                                  {c.colorName}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Duo Visual Preview Summary Card */}
                    <div className="text-[11px] text-amber-950 bg-amber-50/90 border border-amber-200/80 p-3 rounded-2xl flex items-center justify-between gap-3 shadow-2xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex items-center -space-x-2 shrink-0">
                          <img
                            src={getImageUrl(product.images[0])}
                            alt={currentDuoCandle?.name}
                            className={`w-11 h-11 rounded-xl object-cover border-2 shadow-xs cursor-pointer transition-transform hover:scale-105 ${
                              activeImage === product.images[0] ? 'border-amber-600 ring-2 ring-amber-400' : 'border-white'
                            }`}
                            onClick={() => {
                              setActiveImage(product.images[0]);
                              setActiveMedia('image');
                            }}
                            title={`Click to preview Color 1: ${currentDuoCandle?.name}`}
                          />
                          <img
                            src={getImageUrl(secondCandle.image)}
                            alt={secondCandle.name}
                            className={`w-11 h-11 rounded-xl object-cover border-2 shadow-xs cursor-pointer transition-transform hover:scale-105 ${
                              activeImage === secondCandle.image ? 'border-amber-600 ring-2 ring-amber-400' : 'border-white'
                            }`}
                            onClick={() => {
                              setActiveImage(secondCandle.image);
                              setActiveMedia('image');
                            }}
                            title={`Click to preview Color 2: ${secondCandle.name}`}
                          />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-serif font-bold text-charcoal-dark text-xs truncate leading-tight">
                            {currentDuoCandle?.name} + {secondCandle?.name}
                          </span>
                          <span className="text-[10px] text-charcoal-light truncate">
                            Both candle colors included for ₹999 (Click photo to preview)
                          </span>
                        </div>
                      </div>
                      <span className="font-serif font-bold text-sm text-amber-950 shrink-0">₹999</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Order Controls & Actions */}
            {!isOutOfStock && (
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center border border-cream-dark/80 rounded-xl bg-cream-light overflow-hidden shrink-0">
                  <button 
                    onClick={() => handleQuantityChange('dec')}
                    className="p-2.5 hover:bg-cream-dark/30 transition-colors text-charcoal"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-bold w-10 text-center text-xs">{quantity}</span>
                  <button 
                    onClick={() => handleQuantityChange('inc')}
                    className="p-2.5 hover:bg-cream-dark/30 transition-colors text-charcoal"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button 
                  onClick={handleAddToCart}
                  className={`flex-1 min-w-[140px] font-bold py-3 px-6 rounded-xl transition-all shadow-sm text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer ${
                    addedToCart
                      ? 'bg-emerald-600 text-white scale-102 shadow-md'
                      : 'bg-sage hover:bg-sage-dark text-white'
                  }`}
                >
                  {addedToCart ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Added to Cart!</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>Add to Cart</span>
                    </>
                  )}
                </button>

                <button 
                  onClick={handleBuyNow}
                  className="flex-1 min-w-[140px] bg-gold hover:bg-gold-dark text-white font-bold py-3 px-6 rounded-xl transition-all shadow-sm text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                >
                  <span>Buy Now</span>
                </button>
              </div>
            )}

            {/* Wishlist & Share Toolbar */}
            <div className="flex items-center gap-3 border-b border-cream-dark/40 pb-4">
              <button 
                onClick={() => toggleWishlist(product)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider border shadow-sm transition-all focus:outline-none ${
                  isInWishlist(product._id)
                    ? 'bg-lavender text-charcoal-dark border-lavender-dark'
                    : 'bg-white/80 text-charcoal border-cream-dark hover:bg-cream/40'
                }`}
              >
                <Heart className="w-3.5 h-3.5 fill-current" />
                <span>{isInWishlist(product._id) ? 'Wishlisted' : 'Add to Wishlist'}</span>
              </button>

              <button 
                onClick={handleShare}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider bg-white/80 text-charcoal border border-cream-dark hover:bg-cream/40 shadow-sm transition-all relative focus:outline-none"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
                {shareSuccess && (
                  <span className="absolute -top-9 left-1/2 -translate-x-1/2 bg-charcoal text-white text-[9px] font-bold px-2 py-1 rounded shadow animate-fade-in whitespace-nowrap">
                    URL Copied!
                  </span>
                )}
              </button>
            </div>

            {/* Description & Detailed Sections */}
            <div className="flex flex-col gap-4 text-xs leading-relaxed text-charcoal/80">
              
              {/* Product Overview / Description */}
              {shortDesc && (
                <div className="bg-cream/50 p-4.5 rounded-2xl border border-cream-dark/40 space-y-2.5 text-charcoal/85">
                  {shortDesc.split('\n\n').map((para, i) => (
                    <p key={i} className="leading-relaxed">{para}</p>
                  ))}
                </div>
              )}

              {/* Sacred Benefits */}
              {benefits.length > 0 && (
                <div className="glass p-5 rounded-2xl border border-cream-dark/40">
                  <h4 className="font-serif text-charcoal-dark font-bold mb-3 uppercase tracking-wide text-[11px] flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-gold-dark" />
                    <span>Sacred Benefits & Purpose</span>
                  </h4>
                  <ul className="flex flex-col gap-2 text-charcoal/80 pl-1">
                    {benefits.map((b, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="text-sage font-bold shrink-0 mt-0.5">•</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Ingredients & Composition */}
              {ingredients && (
                <div className="glass p-5 rounded-2xl border border-cream-dark/40">
                  <h4 className="font-serif text-charcoal-dark font-bold mb-2 uppercase tracking-wide text-[11px] flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-sage" />
                    <span>Ingredients & Composition</span>
                  </h4>
                  <p className="text-charcoal/80 leading-relaxed text-xs pl-1">{ingredients}</p>
                </div>
              )}

              {/* How to Use / Ritual Application */}
              {howToUse && (
                <div className="glass p-5 rounded-2xl border border-cream-dark/40">
                  <h4 className="font-serif text-charcoal-dark font-bold mb-3 uppercase tracking-wide text-[11px] flex items-center gap-2">
                    <Flame className="w-3.5 h-3.5 text-amber-600" />
                    <span>How to Use & Ritual Application</span>
                  </h4>
                  <div className="text-charcoal/80 whitespace-pre-line leading-relaxed pl-1">
                    {howToUse}
                  </div>
                </div>
              )}

              {/* When to Use It */}
              {whenToUse.length > 0 && (
                <div className="glass p-5 rounded-2xl border border-cream-dark/40">
                  <h4 className="font-serif text-charcoal-dark font-bold mb-3 uppercase tracking-wide text-[11px] flex items-center gap-2">
                    <Moon className="w-3.5 h-3.5 text-lavender-dark" />
                    <span>When to Use</span>
                  </h4>
                  <ul className="flex flex-col gap-2 text-charcoal/80 pl-1">
                    {whenToUse.map((item, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="text-lavender-dark font-bold shrink-0 mt-0.5">✦</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Create Your Ritual */}
              {ritual && (
                <div className="p-5 rounded-2xl bg-linear-to-br from-cream to-gold/10 border border-gold/30">
                  <h4 className="font-serif text-charcoal-dark font-bold mb-2.5 uppercase tracking-wide text-[11px] flex items-center gap-2">
                    <Sun className="w-3.5 h-3.5 text-gold-dark" />
                    <span>Create Your Ritual</span>
                  </h4>
                  <div className="text-charcoal/85 whitespace-pre-line leading-relaxed italic">
                    {ritual}
                  </div>
                </div>
              )}

              {/* The Ascension Way */}
              {ascensionWay && (
                <div className="p-5 rounded-2xl bg-charcoal-dark text-white border border-gold/30 shadow-sm">
                  <div className="flex items-center gap-2 text-gold text-xs font-serif uppercase tracking-widest font-bold mb-2">
                    <Heart className="w-3.5 h-3.5 fill-current" />
                    <span>The Ascension Way</span>
                  </div>
                  <div className="text-cream/90 whitespace-pre-line leading-relaxed font-serif text-xs">
                    {ascensionWay}
                  </div>
                </div>
              )}

              {/* Important Information / Safety */}
              {safety && (
                <div className="p-4.5 rounded-2xl bg-amber-50/90 border border-amber-200/80 text-amber-950">
                  <h4 className="font-bold uppercase tracking-wide text-[10px] mb-1.5 flex items-center gap-1.5 text-amber-900">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
                    <span>Important Safety & Use Information</span>
                  </h4>
                  <p className="text-amber-900/90 leading-relaxed text-[11px]">{safety}</p>
                </div>
              )}

            </div>

          </div>

        </div>

        {/* Sacred Product Video Showcase */}
        {videoInfo && (
          <div className="border-t border-cream-dark/50 pt-8 sm:pt-10 text-left">
            <div className="bg-linear-to-br from-cream/90 via-cream-light to-gold/10 p-5 sm:p-8 rounded-3xl border border-gold/30 shadow-xs">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-gold/15 text-gold-dark rounded-full text-[11px] font-bold uppercase tracking-wider mb-2 border border-gold/30">
                    <Video className="w-3.5 h-3.5" />
                    <span>Sacred Video Showcase & Ritual Guide</span>
                  </div>
                  <h2 className="font-serif text-xl sm:text-2xl font-bold text-charcoal-dark">
                    Experience {product.name}
                  </h2>
                  <p className="text-xs text-charcoal/70 mt-1 max-w-2xl">
                    Immerse yourself in the authentic visual details, divine craftsmanship, and energizing frequency of this sacred creation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveMedia('video');
                    window.scrollTo({ top: 180, behavior: 'smooth' });
                  }}
                  className="self-start md:self-center inline-flex items-center gap-2 bg-charcoal hover:bg-charcoal-dark text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-xs shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-gold text-gold" />
                  <span>Play in Main Showcase</span>
                </button>
              </div>

              <div className="w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-lg border border-cream-dark/60 max-w-5xl mx-auto">
                {videoInfo.type === 'direct' ? (
                  <video 
                    src={getImageUrl(videoInfo.embedUrl)} 
                    controls 
                    playsInline
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <iframe 
                    src={videoInfo.embedUrl} 
                    title={`${product.name} Video Showcase`}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Customer Reviews Section */}
        <div className="border-t border-cream-dark/50 pt-10 text-left">
          <h2 className="font-serif text-lg md:text-xl font-bold text-charcoal-dark uppercase tracking-wider mb-6 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-sage" />
            <span>Customer Reviews</span>
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            
            {/* Average Rating Stats / Summary */}
            <div className="glass p-5 rounded-2xl border border-cream-dark/50 flex flex-col gap-3 font-sans text-xs">
              <h4 className="font-serif font-bold text-charcoal-dark text-sm">Reviews Summary</h4>
              <div className="flex items-center gap-2.5">
                <span className="text-3xl font-bold font-serif text-gold-dark">
                  {product.reviews && product.reviews.length > 0 
                    ? (product.reviews.reduce((acc, r) => acc + r.rating, 0) / product.reviews.length).toFixed(1)
                    : '5.0'}
                </span>
                <div className="flex flex-col gap-0.5">
                  <div className="flex text-gold">
                    {[1,2,3,4,5].map(n => <Star key={n} className="w-3.5 h-3.5 fill-current" />)}
                  </div>
                  <span className="text-[10px] text-charcoal-light">Based on {product.reviews?.length || 0} reviews</span>
                </div>
              </div>
              <p className="text-charcoal-light mt-1 border-t border-cream-dark/45 pt-3 leading-relaxed">
                Shared opinions and experiences assist in aligning intention. Clean frequencies support the collective.
              </p>
            </div>

            {/* Reviews List & Post Form */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              
              {/* Existing Reviews */}
              {product.reviews && product.reviews.length > 0 ? (
                <div className="flex flex-col gap-4">
                  {product.reviews.map((rev) => (
                    <div key={rev._id} className="glass p-5 rounded-2xl border border-cream-dark/45 flex flex-col gap-2 font-sans text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-charcoal-dark">{rev.name}</span>
                        <span className="text-[10px] text-charcoal-light">{new Date(rev.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div className="flex text-gold">
                        {[1,2,3,4,5].map(n => (
                          <Star key={n} className={`w-3 h-3 ${n <= rev.rating ? 'fill-current' : 'text-charcoal/15'}`} />
                        ))}
                      </div>
                      <p className="text-charcoal/70 leading-relaxed mt-1">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass p-8 rounded-2xl border border-cream-dark/40 text-center flex flex-col items-center justify-center text-charcoal-light gap-2">
                  <MessageSquare className="w-8 h-8 opacity-40 text-sage" />
                  <span className="text-xs font-semibold">No reviews yet</span>
                  <span className="text-[10px] max-w-xs">Be the first to share your experience with this sacred healing product.</span>
                </div>
              )}

              {/* Leave a Review Form */}
              {user ? (
                <form onSubmit={handleReviewSubmit} className="glass p-5 rounded-2xl border border-cream-dark/50 flex flex-col gap-3 font-sans text-xs">
                  <h4 className="font-serif font-bold text-charcoal-dark text-sm border-b border-cream-dark pb-2">Leave a Review</h4>
                  
                  {reviewSuccess && (
                    <div className="bg-sage/10 text-sage border border-sage/20 p-3 rounded-xl flex items-center gap-2 font-semibold">
                      <CheckCircle className="w-4.5 h-4.5" />
                      <span>{reviewSuccess}</span>
                    </div>
                  )}

                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-charcoal-light uppercase">Rating</label>
                    <div className="flex gap-1.5 text-gold mt-1">
                      {[1,2,3,4,5].map(n => (
                        <button 
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          className="focus:outline-none transition-transform hover:scale-110"
                        >
                          <Star className={`w-5 h-5 ${n <= rating ? 'fill-current' : 'text-charcoal/15'}`} />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 mt-1">
                    <label className="text-[10px] font-bold text-charcoal-light uppercase">Comment</label>
                    <textarea 
                      required
                      rows="3" 
                      placeholder="Share your spiritual alignment and experiences..."
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 text-charcoal focus:outline-none focus:border-sage transition-all mt-1"
                    />
                  </div>

                  <button 
                    type="submit"
                    disabled={reviewLoading}
                    className="bg-sage hover:bg-sage-dark text-white font-bold py-2.5 px-6 rounded-xl transition-colors text-[10px] uppercase tracking-wider shadow-sm self-start mt-2"
                  >
                    {reviewLoading ? 'Submitting...' : 'Submit Review'}
                  </button>
                </form>
              ) : (
                <div className="glass p-4 rounded-xl border border-cream-dark/40 text-center text-xs">
                  Please <Link to="/login" className="text-gold font-bold hover:underline">Log In</Link> to share a rating and review for this product.
                </div>
              )}

            </div>

          </div>
        </div>

        {/* Related Products Section */}
        {relatedProducts.length > 0 && (
          <div className="border-t border-cream-dark/50 pt-10 text-left">
            <h2 className="font-serif text-lg md:text-xl font-bold text-charcoal-dark uppercase tracking-wider mb-6">
              Related Products
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-6">
              {relatedProducts.map((p) => (
                <div key={p._id} className="glass rounded-xl sm:rounded-2xl overflow-hidden flex flex-col p-2.5 sm:p-4 shadow-xs sm:shadow-sm border border-cream-dark/40 hover:shadow-md transition-all duration-300 relative group">
                  <Link to={`/product/${p._id}`} className="h-32 sm:h-40 bg-cream rounded-lg sm:rounded-xl overflow-hidden mb-2 sm:mb-3 block">
                    <img 
                      src={p.images && p.images[0] ? getImageUrl(p.images[0], { thumb: true }) : "https://images.unsplash.com/photo-1615627121117-e3278bc8b1db?auto=format&fit=crop&w=400&q=80"} 
                      alt={p.name} 
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "https://images.unsplash.com/photo-1615627121117-e3278bc8b1db?auto=format&fit=crop&w=400&q=80";
                      }}
                      className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-500" 
                    />
                  </Link>
                  <div className="flex flex-col text-left gap-1 flex-1 font-sans text-xs">
                    <span className="text-[8px] sm:text-[9px] uppercase tracking-widest text-sage font-bold">{p.category}</span>
                    <Link to={`/product/${p._id}`}>
                      <h4 className="font-serif font-bold text-xs sm:text-sm text-charcoal-dark truncate hover:text-gold transition-colors">{p.name}</h4>
                    </Link>
                    <p className="font-bold text-gold-dark text-xs sm:text-sm mt-0.5 sm:mt-1">
                      ₹{p.pricing || (p.name && p.name.toLowerCase().includes('boat') ? 475 : 375)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default ProductDetails;
