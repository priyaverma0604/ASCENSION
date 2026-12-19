import React, { useState, useEffect, useLayoutEffect, useContext, useRef, useMemo } from 'react';
import { useSearchParams, useNavigate, useNavigationType, Link } from 'react-router-dom';
import { Search, ShoppingBag, Heart, Trash2, Plus, Minus, CreditCard, Compass, ChevronRight, User, CheckCircle, AlertTriangle, UploadCloud, Smartphone, ShieldCheck, Zap, Camera, RefreshCw, X, Sparkles, Image as ImageIcon, Check, Landmark, Copy } from 'lucide-react';
import axios from 'axios';
import { cachedGet, peekCache } from '../utils/apiCache';
import { CartContext } from '../context/CartContext';
import { WishlistContext } from '../context/WishlistContext';
import { AuthContext } from '../context/AuthContext';
import { DIWALI_DUO_CANDLES, getDiwaliCandleInfo, isDiwaliOfferCandle } from '../data/diwaliOffers';

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

import getImageUrl from '../utils/imageUrl';

export const getZodiacFromDate = (dateString) => {
  if (!dateString) return null;
  const parts = dateString.split('-');
  if (parts.length < 3) return null;
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  if (isNaN(month) || isNaN(day)) return null;

  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return "Aries";
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return "Taurus";
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return "Gemini";
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return "Cancer";
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return "Leo";
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return "Virgo";
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return "Libra";
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return "Scorpio";
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return "Sagittarius";
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return "Capricorn";
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return "Aquarius";
  if ((month === 2 && day >= 19) || (month === 3 && day <= 20)) return "Pisces";

  return null;
};

const SHOP_STATE_KEY = 'ascension_shop_state';

const readSavedShopState = () => {
  try {
    return JSON.parse(sessionStorage.getItem(SHOP_STATE_KEY) || 'null');
  } catch {
    return null;
  }
};

const Shop = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const activeTab = searchParams.get('tab') || 'shop'; // 'shop', 'cart', 'wishlist', 'orders'

  const { user } = useContext(AuthContext);
  const { cart, addToCart, removeFromCart, updateQuantity, clearCart, getCartCount, getCartTotal } = useContext(CartContext);
  const { wishlist, toggleWishlist, isInWishlist } = useContext(WishlistContext);

  const isBackNav = navigationType === 'POP';
  const savedShopState = useRef(isBackNav ? readSavedShopState() : null);
  const cachedProductsData = peekCache('/api/products', { summary: 'true' });

  // E-commerce state (hydrates synchronously from cache so Back navigation never flashes shimmer)
  const [allProducts, setAllProducts] = useState(() => cachedProductsData?.data || []);
  const [loading, setLoading] = useState(() => !cachedProductsData?.data);
  const [search, setSearch] = useState(() => (isBackNav && savedShopState.current?.search) || '');
  const [category, setCategory] = useState(
    () => searchParams.get('category') || (isBackNav && savedShopState.current?.category) || 'All'
  );
  const [sort, setSort] = useState(() => (isBackNav && savedShopState.current?.sort) || '');
  const lastScrollYRef = useRef(0);
  const hasRestoredScrollRef = useRef(false);
  const [myOrders, setMyOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Checkout state
  const [checkoutActive, setCheckoutActive] = useState(false);
  const [checkoutPaymentMethod, setCheckoutPaymentMethod] = useState('razorpay'); // 'razorpay' or 'upi_qr'
  const [firstName, setFirstName] = useState(user?.name ? user.name.trim().split(' ')[0] : '');
  const [lastName, setLastName] = useState(user?.name ? user.name.trim().split(' ').slice(1).join(' ') : '');
  const [email, setEmail] = useState(user?.email || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('India');
  const [phone, setPhone] = useState(user?.phone || '');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);

  // Sync user details if available
  useEffect(() => {
    if (user) {
      if (!firstName && user.name) {
        const parts = user.name.trim().split(' ');
        setFirstName(parts[0] || '');
        setLastName(parts.slice(1).join(' ') || '');
      }
      if (!email && user.email) setEmail(user.email);
      if (!phone && user.phone) setPhone(user.phone);
    }
  }, [user]);
  const [simulationMode, setSimulationMode] = useState(false);
  const [orderDetails, setOrderDetails] = useState(null);
  const [transactionId, setTransactionId] = useState('');
  const [screenshot, setScreenshot] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [manualPayType, setManualPayType] = useState('bank'); // 'bank' or 'qr'

  // Quick Duo Candle Modal State
  const [duoModalProduct, setDuoModalProduct] = useState(null);
  const [duoModalSecondCandle, setDuoModalSecondCandle] = useState(null);
  const [addedProductId, setAddedProductId] = useState(null);

  const handleQuickAdd = (product, extra = {}) => {
    if (product.name && product.name.toLowerCase().includes('boat')) {
      addToCart({
        ...product,
        _id: `${product._id}_small`,
        name: `${product.name} (Small Size)`,
        pricing: 475,
        selectedSize: 'Small',
        ...extra
      });
    } else {
      addToCart({ ...product, ...extra });
    }
    setAddedProductId(product._id);
    setTimeout(() => setAddedProductId(null), 1500);
  };

  const categoriesList = useMemo(() => {
    const defaultCats = [
      'Diwali Special', 'Energy Bottles', 'Crystals', 'Pyramids', 'Bath Salts', 'Healing Camphor', 'Healing Oils', 'Candles', 'Wax Tablets', 'Sage Leaves'
    ];
    const sourceCats = allProducts.length > 0
      ? Array.from(new Set(allProducts.map(p => p.category).filter(c => c && c !== 'All')))
      : defaultCats;
    const sortedCats = sourceCats.sort((a, b) => {
      if (a === 'Diwali Special') return -1;
      if (b === 'Diwali Special') return 1;
      return 0;
    });
    return ['All', ...sortedCats];
  }, [allProducts]);

  useEffect(() => {
    fetchProducts();
  }, []);

  // Track Shop scroll position continuously so leaving for a product preserves exact offset
  useEffect(() => {
    const onScroll = () => {
      lastScrollYRef.current = window.scrollY || 0;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      try {
        sessionStorage.setItem(
          SHOP_STATE_KEY,
          JSON.stringify({
            scrollY: lastScrollYRef.current,
            category,
            search,
            sort,
          })
        );
      } catch {}
    };
  }, [category, search, sort]);

  // Restore exact scroll offset on Back (POP) once cached or fetched products are in DOM
  useLayoutEffect(() => {
    if (!isBackNav || hasRestoredScrollRef.current || loading || allProducts.length === 0) return;
    const targetY = savedShopState.current?.scrollY;
    if (typeof targetY === 'number' && targetY > 0) {
      hasRestoredScrollRef.current = true;
      window.scrollTo({ top: targetY, left: 0, behavior: 'instant' });
      requestAnimationFrame(() => {
        window.scrollTo({ top: targetY, left: 0, behavior: 'instant' });
      });
    }
  }, [isBackNav, loading, allProducts.length]);

  const products = useMemo(() => {
    let list = allProducts;
    if (category && category !== 'All') {
      list = list.filter(p => p.category === category);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(p =>
        p.name?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q)
      );
    }
    if (sort === 'price-low') {
      return [...list].sort((a, b) => (a.pricing || 0) - (b.pricing || 0));
    }
    if (sort === 'price-high') {
      return [...list].sort((a, b) => (b.pricing || 0) - (a.pricing || 0));
    }
    if (sort === 'newest') {
      return [...list].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }
    return list;
  }, [allProducts, category, search, sort]);

  useEffect(() => {
    if (activeTab === 'orders' && user) {
      fetchMyOrders();
    }
  }, [activeTab, user]);

  // Horoscope Customiser state
  const zodiacs = [
    { 
      name: "Aries", 
      dates: "Mar 21 - Apr 19", 
      element: "Fire", 
      planet: "Mars", 
      crystals: ["Aries", "Carnelian", "Sunstone", "Clear Quartz", "Black Obsidian", "Garnet", "Courage", "Passion", "New Beginnings", "Protection", "Abundance"],
      primaryIntention: "Courage • Passion • New Beginnings",
      primaryBracelet: "Ascension Aries Zodiac Sign Crystal Bracelet",
      desc: "As a bold and confident Fire sign ruled by Mars (Mar 21 - Apr 19), your natural ambition and courageous drive for new beginnings are empowered by Red Carnelian, Sunstone, and Garnet, shielded from burnout by Black Obsidian, and magnified in mental clarity by Clear Quartz."
    },
    { 
      name: "Taurus", 
      dates: "Apr 20 - May 20", 
      element: "Earth", 
      planet: "Venus", 
      crystals: ["Taurus", "Green Aventurine", "Rose Quartz", "Tiger's Eye", "Howlite", "Moss Agate", "Clear Quartz", "Strength", "Stability", "Abundance", "Love", "Health"],
      primaryIntention: "Strength • Stability • Abundance",
      primaryBracelet: "Ascension Taurus Zodiac Sign Crystal Bracelet",
      desc: "Grounded, reliable, and patient under Venus (Apr 20 - May 20), your serene nature, inner strength, and stability are nourished by Green Aventurine for continuous prosperity, Rose Quartz for unconditional love & peace, and Moss Agate for restorative balance."
    },
    { 
      name: "Gemini", 
      dates: "May 21 - Jun 20", 
      element: "Air", 
      planet: "Mercury", 
      crystals: ["Gemini", "Amethyst", "Citrine", "Howlite", "Clear Quartz", "Communication", "Curiosity", "Adaptability", "Abundance", "Manifestation", "Cleansing"],
      primaryIntention: "Communication • Curiosity • Adaptability",
      primaryBracelet: "Ascension Gemini Zodiac Sign Crystal Bracelet",
      desc: "Curious, versatile, and expressive under Mercury (May 21 - Jun 20), your active mind and communication thrive with joyful Citrine for success, soothing Amethyst and Howlite for mental calm and emotional balance, and Clear Quartz for amplified focus."
    },
    { 
      name: "Cancer", 
      dates: "Jun 21 - Jul 22", 
      element: "Water", 
      planet: "Moon", 
      crystals: ["Cancer", "Moonstone", "Blue Lace Agate", "Clear Quartz", "Rose Quartz", "Emotional", "Intuitive", "Protective", "Love", "Protection"],
      primaryIntention: "Emotional • Intuitive • Protective",
      primaryBracelet: "Ascension Cancer Zodiac Sign Crystal Bracelet",
      desc: "Deeply empathetic, intuitive, and protective under the Moon (Jun 21 - Jul 22), your delicate auric field is nurtured by soothing Blue Lace Agate, mystical Moonstone for lunar intuition, and Clear Quartz for pure emotional equilibrium."
    },
    { 
      name: "Leo", 
      dates: "Jul 23 - Aug 22", 
      element: "Fire", 
      planet: "Sun", 
      crystals: ["Leo", "Tiger Eye", "Citrine", "Sunstone", "Pyrite", "Clear Quartz", "Confidence", "Creativity", "Leadership", "Abundance", "Protection"],
      primaryIntention: "Confidence • Creativity • Leadership",
      primaryBracelet: "Ascension Leo Zodiac Sign Crystal Bracelet",
      desc: "Radiant, creative, and sun-governed (Jul 23 - Aug 22), your natural magnetic charisma and visionary leadership align with golden Tiger's Eye for courage, paired with Citrine & Sunstone for regal prosperity and solar fire."
    },
    { 
      name: "Virgo", 
      dates: "Aug 23 - Sep 22", 
      element: "Earth", 
      planet: "Mercury", 
      crystals: ["Virgo", "Aventurine", "Jade", "Moonstone", "Clear Quartz", "Moss Agate", "Practical", "Analytical", "Kind", "Health", "Abundance"],
      primaryIntention: "Practical • Analytical • Kind",
      primaryBracelet: "Ascension Virgo Zodiac Sign Crystal Bracelet",
      desc: "Practical, analytical, and kind-hearted under Mercury (Aug 23 - Sep 22), your devoted nature thrives with Green Jade and Moss Agate for physical healing and prosperity, Moonstone for intuitive balance, and Clear Quartz for analytical clarity."
    },
    { 
      name: "Libra", 
      dates: "Sep 23 - Oct 22", 
      element: "Air", 
      planet: "Venus", 
      crystals: ["Libra", "Rose Quartz", "Amethyst", "Moonstone", "Clear Quartz", "Harmony", "Balance", "Love", "Cleansing"],
      primaryIntention: "Harmony • Balance • Love",
      primaryBracelet: "Ascension Libra Zodiac Sign Crystal Bracelet",
      desc: "Graceful, aesthetic, and diplomatic under Venus (Sep 23 - Oct 22), your quest for divine harmony and soul connections is enriched by Rose Quartz for unconditional love, Amethyst for inner peace, and Moonstone for emotional diplomacy."
    },
    { 
      name: "Scorpio", 
      dates: "Oct 23 - Nov 21", 
      element: "Water", 
      planet: "Pluto", 
      crystals: ["Scorpio", "Amethyst", "Obsidian", "Smoky Quartz", "Clear Quartz", "Passionate", "Intuitive", "Transformative", "Protection", "Cleansing"],
      primaryIntention: "Passionate • Intuitive • Transformative",
      primaryBracelet: "Ascension Scorpio Zodiac Sign Crystal Bracelet",
      desc: "Passionate, magnetic, and deeply intuitive under Pluto (Oct 23 - Nov 21), your transformative power is anchored by protective Black Obsidian, transmuted by Smoky Quartz, and illuminated by deep Amethyst for psychic shield."
    },
    { 
      name: "Sagittarius", 
      dates: "Nov 22 - Dec 21", 
      element: "Fire", 
      planet: "Jupiter", 
      crystals: ["Sagittarius", "Lapis Lazuli", "Citrine", "Amethyst", "Clear Quartz", "Adventurous", "Optimistic", "Truth-Seeking", "Manifestation", "Abundance"],
      primaryIntention: "Adventurous • Optimistic • Truth-Seeking",
      primaryBracelet: "Ascension Sagittarius Zodiac Sign Crystal Bracelet",
      desc: "Adventurous, philosophical, and optimistic under Jupiter (Nov 22 - Dec 21), your truth-seeking spirit is amplified by royal Lapis Lazuli for higher wisdom, golden Citrine for expansive wealth luck, and Amethyst for divine insight."
    },
    { 
      name: "Capricorn", 
      dates: "Dec 22 - Jan 19", 
      element: "Earth", 
      planet: "Saturn", 
      crystals: ["Capricorn", "Onyx", "Obsidian", "Smoky Quartz", "Labradorite", "Clear Quartz", "Disciplined", "Ambitious", "Strong", "Protection", "Abundance"],
      primaryIntention: "Disciplined • Ambitious • Strong",
      primaryBracelet: "Ascension Capricorn Zodiac Sign Crystal Bracelet",
      desc: "Disciplined, ambitious, and unshakably strong under Saturn (Dec 22 - Jan 19), your empire-building vision is fortified by Black Onyx and Smoky Quartz for stamina and grounding, alongside Labradorite for strategic breakthroughs."
    },
    { 
      name: "Aquarius", 
      dates: "Jan 20 - Feb 18", 
      element: "Air", 
      planet: "Uranus", 
      crystals: ["Aquarius", "Lapis Lazuli", "Aquamarine", "Moonstone", "Labradorite", "Clear Quartz", "Innovative", "Independent", "Humanitarian", "Manifestation", "Cleansing"],
      primaryIntention: "Innovative • Independent • Humanitarian",
      primaryBracelet: "Ascension Aquarius Zodiac Sign Crystal Bracelet",
      desc: "Innovative, independent, and humanitarian under Uranus (Jan 20 - Feb 18), your visionary ideas and inventive genius are empowered by royal Lapis Lazuli, flowing Aquamarine for clear intuition, and Rainbow Moonstone for cosmic insight."
    },
    { 
      name: "Pisces", 
      dates: "Feb 19 - Mar 20", 
      element: "Water", 
      planet: "Neptune", 
      crystals: ["Pisces", "Amethyst", "Aquamarine", "Moonstone", "Fluorite", "Clear Quartz", "Intuitive", "Compassionate", "Creative", "Love", "Cleansing"],
      primaryIntention: "Intuitive • Compassionate • Creative",
      primaryBracelet: "Ascension Pisces Zodiac Sign Crystal Bracelet",
      desc: "Intuitive, compassionate, and artistic under Neptune (Feb 19 - Mar 20), your soulful mystic nature is cocooned and nurtured by deep Amethyst for spiritual shielding, oceanic Aquamarine for calming emotional tides, and Fluorite for creative flow."
    }
  ];

  const [selectedZodiac, setSelectedZodiac] = useState(zodiacs[0]);
  const [selectedIntentionFilter, setSelectedIntentionFilter] = useState('All');
  const [allProductsForCustomise, setAllProductsForCustomise] = useState([]);
  const [loadingCustomise, setLoadingCustomise] = useState(false);

  useEffect(() => {
    if (activeTab === 'customise') {
      fetchAllProductsForCustomise();
    }
  }, [activeTab]);

  const fetchAllProductsForCustomise = async () => {
    if (allProducts.length > 0) {
      setAllProductsForCustomise(allProducts);
      return;
    }
    setLoadingCustomise(true);
    try {
      const { data } = await cachedGet('/api/products', {
        params: { summary: 'true' },
        ttlMs: 300000
      });
      if (data.success) {
        setAllProducts(data.data);
        setAllProductsForCustomise(data.data);
      }
    } catch (err) {
      console.error('Error loading customize products:', err);
    } finally {
      setLoadingCustomise(false);
    }
  };

  const getRecommendedProducts = () => {
    if (!selectedZodiac) return [];
    return allProductsForCustomise.filter(product => {
      // If an intention filter is selected
      if (selectedIntentionFilter !== 'All') {
        const intentionMatch = 
          product.name?.toLowerCase().includes(selectedIntentionFilter.toLowerCase()) ||
          product.description?.toLowerCase().includes(selectedIntentionFilter.toLowerCase());
        if (!intentionMatch) return false;
      }

      return selectedZodiac.crystals.some(crystal => {
        const titleMatch = product.name?.toLowerCase().includes(crystal.toLowerCase());
        const descMatch = product.description?.toLowerCase().includes(crystal.toLowerCase());
        return titleMatch || descMatch;
      });
    });
  };

  // Horoscope Photo & Selfie Customizer State
  const [custIntention, setCustIntention] = useState('General Harmony');
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [custName, setCustName] = useState(user ? user.name : '');
  const [custContact, setCustContact] = useState(user?.phone || '');
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [uploadSubmitting, setUploadSubmitting] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [autoDetectedZodiac, setAutoDetectedZodiac] = useState('');

  // Sync logged in user details
  useEffect(() => {
    if (user) {
      if (user.name) setCustName(user.name);
      if (user.phone) setCustContact(user.phone);
    }
  }, [user]);

  // Handle Birth Date change and auto-detect astrological sun sign
  const handleBirthDateChange = (dateVal) => {
    setBirthDate(dateVal);
    const signName = getZodiacFromDate(dateVal);
    if (signName) {
      const match = zodiacs.find(z => z.name.toLowerCase() === signName.toLowerCase());
      if (match) {
        setSelectedZodiac(match);
        setAutoDetectedZodiac(signName);
      }
    } else {
      setAutoDetectedZodiac('');
    }
  };

  // Live Camera state
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState('user'); // 'user' or 'environment'
  const [cameraError, setCameraError] = useState('');
  const [isCapturing, setIsCapturing] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const startCamera = async (facing = cameraFacing) => {
    setCameraError('');
    setIsCameraActive(true);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facing,
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error('Camera access error:', err);
      setCameraError('Unable to access camera. Please allow camera permissions or upload a photo from your device.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
    setCameraError('');
  };

  const switchCameraFacing = async () => {
    const nextFacing = cameraFacing === 'user' ? 'environment' : 'user';
    setCameraFacing(nextFacing);
    await startCamera(nextFacing);
  };

  const captureLiveSelfie = () => {
    if (!videoRef.current || !canvasRef.current) return;
    setIsCapturing(true);
    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const width = video.videoWidth || 640;
      const height = video.videoHeight || 480;

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      // Mirror horizontally when front-facing for natural selfie orientation
      if (cameraFacing === 'user') {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, width, height);

      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], `live_selfie_${Date.now()}.jpg`, { type: 'image/jpeg' });
          setSelectedPhoto(file);
          setPhotoPreview(URL.createObjectURL(blob));
          stopCamera();
        }
        setIsCapturing(false);
      }, 'image/jpeg', 0.92);
    } catch (err) {
      console.error('Error capturing selfie:', err);
      setIsCapturing(false);
    }
  };

  const handlePhotoFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        alert('Please select an image file (JPEG, PNG, WEBP).');
        return;
      }
      setSelectedPhoto(file);
      setPhotoPreview(URL.createObjectURL(file));
      stopCamera();
    }
  };

  const clearPhoto = () => {
    setSelectedPhoto(null);
    setPhotoPreview('');
    stopCamera();
  };

  // Clean up camera stream on tab change or unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [activeTab]);

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      alert('Please sign in to submit your horoscope & aura customization request. Your personalized crystal recommendation will be sent to your registered account email.');
      navigate('/login?redirect=/shop?tab=customise');
      return;
    }

    if (!selectedPhoto && !photoPreview) {
      alert('Please take a live selfie or upload your photo for the facial energy and horoscope reading.');
      return;
    }

    setUploadSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', custName || user.name);
      formData.append('email', user.email);
      formData.append('phone', custContact || user.phone || '');
      formData.append('message', `[HOROSCOPE & AURA PHOTO CUSTOMIZATION REQUEST]
Name: ${custName || user.name}
Registered Account Email: ${user.email}
WhatsApp/Contact: ${custContact || user.phone || 'Not specified'}
Selected Zodiac: ${selectedZodiac?.name || 'Not specified'}
Primary Intention: ${custIntention}
Birth Date: ${birthDate || 'Not specified'}
Birth Time: ${birthTime || 'Not specified'}
Birth Place: ${birthPlace || 'Not specified'}
Attached Photo: ${selectedPhoto ? selectedPhoto.name : 'Selfie'}`);

      if (selectedPhoto) {
        formData.append('paymentScreenshot', selectedPhoto);
      }

      const { data } = await axios.post('/api/contacts', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (data.success) {
        setUploadSuccess(true);
        setBirthDate('');
        setBirthTime('');
        setBirthPlace('');
        setAutoDetectedZodiac('');
        setCustContact('');
        setSelectedPhoto(null);
        setPhotoPreview('');
        stopCamera();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit customization request. Please try again.');
    } finally {
      setUploadSubmitting(false);
    }
  };

  const fetchProducts = async () => {
    if (allProducts.length === 0) {
      setLoading(true);
    }
    try {
      const { data } = await cachedGet('/api/products', {
        params: { summary: 'true' },
        ttlMs: 300000
      });
      if (data.success) {
        setAllProducts(data.data);
      }
    } catch (err) {
      console.error('Error fetching products:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchMyOrders = async () => {
    setLoadingOrders(true);
    try {
      const { data } = await axios.get('/api/orders/myorders');
      if (data.success) {
        setMyOrders(data.data);
      }
    } catch (err) {
      console.error('Error fetching user orders:', err.message);
    } finally {
      setLoadingOrders(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
  };

  const handleCategorySelect = (cat) => {
    setCategory(cat);
    setSearchParams({ category: cat, tab: 'shop' });
  };

  const handleRazorpayCheckout = async () => {
    if (!firstName.trim()) {
      alert('Please enter your first name.');
      return;
    }
    if (!phone.trim()) {
      alert('Please enter your phone number for delivery updates.');
      return;
    }
    if (!address.trim() || !city.trim() || !stateName.trim() || !postalCode.trim()) {
      alert('Please fill out all shipping address fields (street, city, state, postal code).');
      return;
    }

    setCheckoutLoading(true);
    try {
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        alert('Razorpay payment gateway failed to load. Please check your internet connection.');
        setCheckoutLoading(false);
        return;
      }

      const customerFullName = `${firstName.trim()} ${lastName.trim()}`.trim() || firstName.trim();
      const shippingPayload = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        name: customerFullName,
        email: email.trim(),
        address: address.trim(),
        city: city.trim(),
        state: stateName.trim(),
        postalCode: postalCode.trim(),
        country: country.trim() || 'India',
        phone: phone.trim()
      };

      const itemsPayload = cart.map(item => {
        const prodId = String(item.product?._id || '');
        const cleanId = prodId.includes('_') ? prodId.split('_')[0] : prodId;
        return {
          product: cleanId,
          name: item.product?.name,
          price: item.product?.pricing || item.product?.price,
          quantity: item.quantity
        };
      });

      const { data } = await axios.post('/api/orders', {
        items: itemsPayload,
        shippingAddress: shippingPayload
      });

      if (!data.success) {
        alert(data.message || 'Failed to create order');
        setCheckoutLoading(false);
        return;
      }

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_live_TZqxQy6crShQ65',
        amount: data.data.amount,
        currency: data.data.currency,
        name: 'Ascension by Sonali Bhasin Kumar',
        description: `Order Payment (${cart.length} items)`,
        image: '/logo.png',
        order_id: data.data.orderId,
        prefill: {
          name: customerFullName,
          email: email.trim() || (user?.email || ''),
          contact: phone.trim()
        },
        theme: {
          color: '#8A9A86'
        },
        handler: async function (response) {
          setCheckoutLoading(true);
          try {
            const verifyRes = await axios.post('/api/orders/verify', {
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature
            });

            if (verifyRes.data.success) {
              clearCart();
              setCheckoutSuccess(true);
            }
          } catch (err) {
            alert(err.response?.data?.message || 'Payment verification failed');
          } finally {
            setCheckoutLoading(false);
          }
        },
        modal: {
          ondismiss: function () {
            setCheckoutLoading(false);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response) {
        alert(`Payment failed: ${response.error.description}`);
        setCheckoutLoading(false);
      });
      rzp.open();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to initialize Razorpay checkout');
      setCheckoutLoading(false);
    }
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    if (!firstName.trim()) {
      alert('Please enter your first name.');
      return;
    }
    if (!phone.trim()) {
      alert('Please enter your mobile phone number.');
      return;
    }
    if (!address.trim() || !city.trim() || !stateName.trim() || !postalCode.trim()) {
      alert('Please fill out all shipping address fields.');
      return;
    }
    if (!transactionId || !screenshot) {
      alert('Please enter your transaction Reference ID and upload the receipt screenshot.');
      return;
    }
    setCheckoutLoading(true);

    try {
      const customerFullName = `${firstName.trim()} ${lastName.trim()}`.trim() || firstName.trim();
      const itemsPayload = cart.map(item => {
        const prodId = String(item.product?._id || '');
        const cleanId = prodId.includes('_') ? prodId.split('_')[0] : prodId;
        return {
          product: cleanId,
          name: item.product?.name,
          price: item.product?.pricing || item.product?.price,
          quantity: item.quantity
        };
      });
      const formData = new FormData();
      formData.append('items', JSON.stringify(itemsPayload));
      formData.append('shippingAddress', JSON.stringify({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        name: customerFullName,
        email: email.trim(),
        address: address.trim(),
        city: city.trim(),
        state: stateName.trim(),
        postalCode: postalCode.trim(),
        country: country.trim() || 'India',
        phone: phone.trim()
      }));
      formData.append('transactionId', transactionId);
      formData.append('paymentScreenshot', screenshot);

      const { data } = await axios.post('/api/orders', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (data.success) {
        clearCart();
        setCheckoutSuccess(true);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to place order');
    } finally {
      setCheckoutLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-6 sm:py-10 px-3 sm:px-6 md:px-8 font-sans">
      <div className="max-w-7xl 2xl:max-w-screen-2xl 3xl:max-w-[1600px] mx-auto flex flex-col gap-6 sm:gap-8">
        
        {/* Navigation Tabs */}
        <div className="flex border-b border-cream-dark/60 gap-3 sm:gap-4 overflow-x-auto pb-2 scrollbar-none whitespace-nowrap">
          <button
            onClick={() => setSearchParams({ tab: 'shop' })}
            className={`text-xs font-bold uppercase tracking-wider pb-2 border-b-2 transition-all shrink-0 ${
              activeTab === 'shop' ? 'border-gold text-gold' : 'border-transparent text-charcoal/60'
            }`}
          >
            Shop Crystals
          </button>
          <button
            onClick={() => setSearchParams({ tab: 'customise' })}
            className={`text-xs font-bold uppercase tracking-wider pb-2 border-b-2 transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'customise' ? 'border-gold text-gold' : 'border-transparent text-charcoal/60'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Horoscope Customiser</span>
          </button>
          <button
            onClick={() => setSearchParams({ tab: 'cart' })}
            className={`text-xs font-bold uppercase tracking-wider pb-2 border-b-2 transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'cart' ? 'border-gold text-gold' : 'border-transparent text-charcoal/60'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>My Cart ({getCartCount()})</span>
          </button>
          <button
            onClick={() => setSearchParams({ tab: 'wishlist' })}
            className={`text-xs font-bold uppercase tracking-wider pb-2 border-b-2 transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'wishlist' ? 'border-gold text-gold' : 'border-transparent text-charcoal/60'
            }`}
          >
            <Heart className="w-4 h-4" />
            <span>Wishlist ({wishlist.length})</span>
          </button>
          {user && (
            <button
              onClick={() => setSearchParams({ tab: 'orders' })}
              className={`text-xs font-bold uppercase tracking-wider pb-2 border-b-2 transition-all shrink-0 ${
                activeTab === 'orders' ? 'border-gold text-gold' : 'border-transparent text-charcoal/60'
              }`}
            >
              Order History
            </button>
          )}
        </div>

        {/* Tab 1: Product Shop Listing */}
        {activeTab === 'shop' && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 sm:gap-8">
            
            {/* Left Sidebar Filters */}
            <div className="flex flex-col gap-4 sm:gap-6 text-left">
              <div>
                <h4 className="font-serif text-xs sm:text-sm font-bold uppercase tracking-wider text-charcoal-dark mb-2 sm:mb-4">
                  Categories
                </h4>
                <div className="flex flex-row lg:flex-col gap-1.5 sm:gap-2 overflow-x-auto pb-2 lg:pb-0 scrollbar-none">
                  {categoriesList.map((cat) => {
                    const isDiwaliSpecial = cat === 'Diwali Special';
                    return (
                      <button
                        key={cat}
                        onClick={() => handleCategorySelect(cat)}
                        className={`text-xs text-left px-3 py-2 rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center justify-between gap-1.5 ${
                          category === cat
                            ? (isDiwaliSpecial ? 'bg-amber-600 text-white font-bold shadow-xs' : 'bg-sage text-white font-bold')
                            : (isDiwaliSpecial ? 'bg-amber-50/80 text-amber-900 hover:bg-amber-100 font-semibold' : 'bg-cream/50 text-charcoal-light hover:bg-cream-dark')
                        }`}
                      >
                        <span>{isDiwaliSpecial ? `🪔 ${cat}` : cat}</span>
                        {isDiwaliSpecial && <span className="text-[9px] bg-amber-600 text-white px-1.5 py-0.5 rounded-full font-bold">Offer</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Products Container */}
            <div className="lg:col-span-3 flex flex-col gap-6">
              
              {/* Search & Sort Panel */}
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-center justify-between">
                <form onSubmit={handleSearchSubmit} className="relative w-full sm:max-w-xs">
                  <input
                    type="text"
                    placeholder="Search spiritual products..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3.5 pl-9 text-xs text-charcoal focus:outline-none focus:border-sage transition-all"
                  />
                  <Search className="w-4 h-4 text-charcoal/50 absolute left-3 top-2.5" />
                </form>
                <div className="flex gap-2 w-full sm:w-auto font-sans text-xs">
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                    className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 focus:outline-none focus:border-sage w-full sm:w-auto"
                  >
                    <option value="">Sort Products</option>
                    <option value="price-low">Price: Low to High</option>
                    <option value="price-high">Price: High to Low</option>
                    <option value="newest">Newest Additions</option>
                  </select>
                </div>
              </div>

              {/* Product Grid */}
              {loading ? (
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-6">
                  {[1, 2, 3, 4].map(n => (
                    <div key={n} className="shimmer h-60 sm:h-72 rounded-2xl w-full"></div>
                  ))}
                </div>
              ) : products.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-6">
                  {products.map((product) => (
                    <div key={product._id} className="glass rounded-xl sm:rounded-2xl overflow-hidden flex flex-col p-2.5 sm:p-4 shadow-xs sm:shadow-sm hover:shadow-md transition-all duration-300 relative border border-cream-dark/40 group">
                      
                      {/* Wishlist Button */}
                      <button
                        onClick={() => toggleWishlist(product)}
                        className={`absolute top-4 right-4 sm:top-6 sm:right-6 z-10 p-1 sm:p-1.5 rounded-full border shadow-xs transition-all focus:outline-none ${
                          isInWishlist(product._id)
                            ? 'bg-lavender text-charcoal-dark border-lavender-dark'
                            : 'bg-white/80 text-charcoal border-cream-dark'
                        }`}
                        aria-label="Toggle Wishlist"
                      >
                        <Heart className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current" />
                      </button>

                      <Link to={`/product/${product._id}`} className="h-32 sm:h-44 bg-cream rounded-lg sm:rounded-xl overflow-hidden relative mb-2 sm:mb-4 block">
                        <img 
                          src={product.images && product.images[0] ? getImageUrl(product.images[0], { thumb: true }) : "https://images.unsplash.com/photo-1615627121117-e3278bc8b1db?auto=format&fit=crop&w=400&q=80"} 
                          alt={product.name} 
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = "https://images.unsplash.com/photo-1615627121117-e3278bc8b1db?auto=format&fit=crop&w=400&q=80";
                          }}
                          className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-500" 
                        />
                        {isDiwaliOfferCandle(product.name) && (
                          <div className="absolute bottom-2 left-2 z-10 bg-amber-600 text-white text-[8px] sm:text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shadow-sm flex items-center gap-1">
                            <span>✨</span> Buy 2 Colors @ ₹999
                          </div>
                        )}
                      </Link>
                      
                      <div className="flex flex-col text-left gap-1 flex-1">
                        <span className="text-[8px] sm:text-[9px] uppercase tracking-widest text-sage font-bold font-sans">
                          {product.category}
                        </span>
                        <Link to={`/product/${product._id}`}>
                          <h3 className="font-serif text-xs sm:text-sm font-bold text-charcoal-dark leading-snug line-clamp-1 hover:text-gold transition-colors">
                            {product.name}
                          </h3>
                        </Link>
                        <p className="text-[10px] sm:text-[11px] text-charcoal-light font-sans line-clamp-2 leading-relaxed flex-1 hidden xs:line-clamp-2">
                          {product.description}
                        </p>
                        <div className="flex justify-between items-center border-t border-cream-dark/50 pt-2 sm:pt-3 mt-2 sm:mt-3 font-sans text-xs">
                          {(() => {
                            const isDuoEligible = isDiwaliOfferCandle(product.name);
                            const isZodiac = product.name && product.name.toLowerCase().includes('zodiac');
                            const isBoat = product.name && product.name.toLowerCase().includes('boat');
                            const sellingPrice = product.pricing || (isBoat ? 475 : (isZodiac ? 1555 : 375));
                            const origPrice = product.originalPrice || (isZodiac ? 1999 : null);
                            const hasDisc = origPrice && Number(origPrice) > Number(sellingPrice);
                            const discPct = hasDisc ? Math.round(((Number(origPrice) - Number(sellingPrice)) / Number(origPrice)) * 100) : 0;
                            return (
                              <div className="flex flex-col gap-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-serif font-bold text-gold-dark text-xs sm:text-sm">
                                    ₹{sellingPrice}
                                  </span>
                                  {isDuoEligible && (
                                    <span className="text-[9px] text-amber-700 font-bold bg-amber-50 px-1.5 py-0.2 rounded">
                                      2 for ₹999
                                    </span>
                                  )}
                                  {hasDisc && !isDuoEligible && (
                                    <>
                                      <span className="font-serif text-[10px] text-charcoal-light line-through decoration-red-400">
                                        ₹{origPrice}
                                      </span>
                                      <span className="text-[8px] font-bold uppercase text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
                                        {discPct}% OFF
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })()}

                          {isDiwaliOfferCandle(product.name) ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => {
                                  setDuoModalProduct(product);
                                  const other = DIWALI_DUO_CANDLES.find(c => !product.name.toLowerCase().includes(c.name.toLowerCase())) || DIWALI_DUO_CANDLES[1];
                                  setDuoModalSecondCandle(other);
                                }}
                                className="bg-amber-600 hover:bg-amber-700 text-white font-bold py-1 sm:py-1.5 px-2 sm:px-2.5 rounded-lg transition-colors text-[9px] sm:text-[10px] uppercase tracking-wider whitespace-nowrap shadow-2xs"
                              >
                                Buy 2 @ ₹999
                              </button>
                              <button
                                onClick={() => handleQuickAdd(product)}
                                className={`font-bold py-1 sm:py-1.5 px-2 rounded-lg transition-all duration-200 text-[9px] sm:text-[10px] uppercase tracking-wider ${
                                  addedProductId === product._id
                                    ? 'bg-emerald-600 text-white scale-105 shadow-xs'
                                    : 'bg-cream-dark/60 hover:bg-cream-dark text-charcoal'
                                }`}
                                title="Add 1 Single Candle (₹555)"
                              >
                                {addedProductId === product._id ? '✓ Added' : '+1'}
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleQuickAdd(product)}
                              className={`font-bold py-1 sm:py-1.5 px-2.5 sm:px-3 rounded-lg transition-all duration-200 text-[9px] sm:text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer ${
                                addedProductId === product._id
                                  ? 'bg-emerald-600 text-white scale-105 shadow-xs'
                                  : 'bg-sage hover:bg-sage-dark text-white'
                              }`}
                            >
                              {addedProductId === product._id ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <span>Add</span>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-20 text-center glass rounded-2xl">
                  <p className="text-xs text-charcoal-light">No products found in this category.</p>
                </div>
              )}

            </div>
          </div>
        )}

        {/* Tab 5: Horoscope Customiser */}
        {activeTab === 'customise' && (
          <div className="flex flex-col gap-8 text-left animate-fade-in">
            {/* Header description */}
            <div className="glass p-6 md:p-8 rounded-3xl border border-gold/30 bg-gradient-to-br from-cream/80 via-white/70 to-cream/40 flex flex-col gap-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-sans text-[10px] sm:text-xs text-gold-dark tracking-[0.25em] font-bold uppercase flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Sacred Energy & Horoscope Alignment
                </span>
                <span className="text-[10px] text-charcoal-light font-medium bg-cream/70 px-3 py-1 rounded-full border border-cream-dark/40">
                  5 Signature Intentions Available
                </span>
              </div>
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal-dark">
                  Find Your Cosmic Crystal Bracelet
                </h2>
                <p className="text-xs sm:text-sm text-charcoal-light leading-relaxed font-sans max-w-3xl mt-1.5">
                  Every zodiac sign vibrates at a unique elemental frequency. Explore our 5 master intention crystal bracelets—<strong>Health & Vitality</strong>, <strong>Protection & Grounding</strong>, <strong>Love & Peace</strong>, <strong>Abundance & Wealth</strong>, and <strong>Cleansing & Higher Vibes</strong>—or upload your photo for a personalized energetic reading.
                </p>
              </div>

              {/* 5 Sacred Intentions Quick-Filter Showcase Bar */}
              <div className="pt-2 border-t border-cream-dark/40 flex flex-col gap-2">
                <span className="text-[10px] uppercase font-bold tracking-wider text-charcoal-light">
                  Filter by Sacred Intention & Crystal:
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'All', label: 'All Crystals', icon: '🌟' },
                    { id: 'Chakra', label: '7 Chakra Balance', icon: '🌈' },
                    { id: 'Zodiac', label: 'Zodiac Bracelets', icon: '♈' },
                    { id: 'Manifestation', label: 'Manifestation (Amethyst)', icon: '🔮' },
                    { id: 'Abundance', label: 'Abundance (Citrine+Pyrite)', icon: '💰' },
                    { id: 'Health', label: 'Health (Green Aventurine)', icon: '🌿' },
                    { id: 'Love', label: 'Love & Peace (Rose Quartz)', icon: '💖' },
                    { id: 'Protection', label: 'Protection (Tiger Eye+Obsidian)', icon: '🛡️' },
                    { id: 'Cleansing', label: 'Cleansing (Clear Quartz)', icon: '✨' },
                    { id: 'Pyrite', label: 'Pyrite Wealth Magnet', icon: '🪙' },
                    { id: 'Tiger Eye', label: 'Tiger Eye Power', icon: '🐯' }
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      onClick={() => setSelectedIntentionFilter(filter.id)}
                      className={`text-xs font-medium px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 cursor-pointer ${
                        selectedIntentionFilter === filter.id
                          ? 'bg-gold text-charcoal-dark font-bold shadow-sm scale-105 border border-gold'
                          : 'bg-white/80 text-charcoal-light hover:bg-cream hover:text-charcoal-dark border border-cream-dark/50'
                      }`}
                    >
                      <span>{filter.icon}</span>
                      <span>{filter.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              {/* Left Column: 12 Zodiac signs selector */}
              <div className="lg:col-span-1 flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-cream-dark/50 pb-2">
                  <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-charcoal-dark">
                    Select Your Zodiac Sign
                  </h4>
                  <span className="text-[10px] text-gold-dark font-medium font-serif">12 Signs</span>
                </div>
                <div className="grid grid-cols-2 xs:grid-cols-3 lg:grid-cols-2 gap-2.5">
                  {zodiacs.map((z) => {
                    const isSelected = selectedZodiac.name === z.name;
                    return (
                      <button
                        key={z.name}
                        onClick={() => setSelectedZodiac(z)}
                        className={`glass p-3 sm:p-3.5 rounded-2xl flex flex-col items-start text-left gap-1 transition-all duration-300 relative overflow-hidden ${
                          isSelected
                            ? 'border-gold bg-gradient-to-br from-gold/15 to-cream-light/40 shadow-md ring-1 ring-gold/40'
                            : 'border-cream-dark/40 hover:border-gold/30 hover:bg-cream-light/35'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-xs font-bold text-charcoal-dark font-serif">{z.name}</span>
                          <span className="text-[9px] text-gold-dark font-bold">
                            {z.primaryIntention?.split('&')[0]?.trim()}
                          </span>
                        </div>
                        <span className="text-[9px] text-charcoal-light font-sans">{z.dates}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Custom guidance and matching shop products */}
              <div className="lg:col-span-2 flex flex-col gap-8">
                {/* Details panel */}
                <div className="glass p-6 md:p-8 rounded-[24px] border border-cream-dark/65 flex flex-col gap-5 shadow-sm relative overflow-hidden bg-white/75">
                  <div className="flex flex-wrap justify-between items-center gap-4 border-b border-cream-dark/65 pb-4">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-gold-dark uppercase tracking-wider font-bold flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> Astrological Resonance Profile
                      </span>
                      <h3 className="font-serif text-2xl font-bold text-charcoal-dark">{selectedZodiac.name}</h3>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[10px] uppercase font-bold tracking-wider text-charcoal-light">
                      <span className="bg-cream/60 p-1.5 px-3 rounded-xl border border-cream-dark/35">Element: <strong className="text-charcoal-dark">{selectedZodiac.element}</strong></span>
                      <span className="bg-cream/60 p-1.5 px-3 rounded-xl border border-cream-dark/35">Ruling Planet: <strong className="text-charcoal-dark">{selectedZodiac.planet}</strong></span>
                    </div>
                  </div>

                  {/* Primary Signature Bracelet Alignment Banner */}
                  {selectedZodiac.primaryBracelet && (() => {
                    const matchingProd = allProductsForCustomise.find(p => p.name?.toLowerCase() === selectedZodiac.primaryBracelet?.toLowerCase() || p.name?.toLowerCase().includes(selectedZodiac.primaryBracelet?.toLowerCase()));
                    const braceletPrice = matchingProd?.pricing || 1555;
                    const braceletOrigPrice = matchingProd?.originalPrice || 1999;
                    return (
                      <div className="p-4 rounded-2xl bg-gradient-to-r from-gold/15 via-cream/40 to-gold/10 border border-gold/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex flex-col gap-1">
                          <span className="text-[9px] font-bold uppercase tracking-wider text-gold-dark flex items-center gap-1">
                            ✨ Primary Astrological Crystal Alignment
                          </span>
                          <h4 className="font-serif text-sm font-bold text-charcoal-dark">
                            {selectedZodiac.primaryBracelet}
                          </h4>
                          <span className="text-[10px] text-charcoal-light font-sans">
                            Harmonizes with <strong>{selectedZodiac.primaryIntention}</strong> frequencies
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            if (matchingProd) {
                              handleQuickAdd(matchingProd);
                            }
                          }}
                          className={`font-bold text-[10px] uppercase tracking-wider py-2 px-4 rounded-xl shadow-xs transition-all duration-200 shrink-0 flex items-center gap-1.5 cursor-pointer ${
                            matchingProd && addedProductId === matchingProd._id
                              ? 'bg-emerald-600 text-white scale-105'
                              : 'bg-gold hover:bg-gold-dark text-charcoal-dark'
                          }`}
                        >
                          {matchingProd && addedProductId === matchingProd._id ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Added to Cart</span>
                            </>
                          ) : (
                            <>
                              <span>Quick Add to Cart (₹{braceletPrice})</span>
                              {braceletOrigPrice > braceletPrice && (
                                <span className="line-through text-charcoal/60 text-[9px] font-normal">₹{braceletOrigPrice}</span>
                              )}
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })()}

                  <div className="flex flex-col gap-2">
                    <h5 className="font-serif text-xs uppercase tracking-wider text-charcoal-dark font-bold">Energy Balancing Guidance:</h5>
                    <p className="text-xs text-charcoal-light leading-relaxed font-sans">
                      {selectedZodiac.desc}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 pt-1 border-t border-cream-dark/35">
                    <h5 className="font-serif text-xs uppercase tracking-wider text-charcoal-dark font-bold">Harmonizing Stones & Manifestation Crystals:</h5>
                    <div className="flex gap-1.5 flex-wrap">
                      {selectedZodiac.crystals.map((c, idx) => (
                        <span key={idx} className="bg-gold/10 text-gold-dark text-[10px] font-bold tracking-wide uppercase px-2.5 py-1 rounded-full border border-gold/20">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Upload Photo / Live Selfie Customizer Form */}
                <div className="glass p-6 md:p-8 rounded-[24px] border border-cream-dark/65 flex flex-col gap-6 shadow-sm bg-white/75 relative">
                  <div className="flex flex-col gap-1 border-b border-cream-dark/50 pb-3 text-left">
                    <div className="flex items-center gap-1.5 text-[10px] text-gold-dark uppercase tracking-wider font-bold">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Facial Aura & Energy Alignment</span>
                    </div>
                    <h3 className="font-serif text-lg sm:text-xl font-bold text-charcoal-dark">Upload Your Photo or Take a Live Selfie</h3>
                    <p className="text-[10px] sm:text-xs text-charcoal-light leading-relaxed font-sans mt-1">
                      Instead of traditional birth charts, our energy masters analyze your natural facial aura, chakra vibrations, and cosmic resonance. Take a live selfie or upload your portrait to receive your custom-tailored gemstone & horoscope bracelet recommendation.
                    </p>
                  </div>

                  {/* User Authentication Status Banner */}
                  {user ? (
                    <div className="p-3.5 bg-gradient-to-r from-emerald-50 via-cream-light/60 to-emerald-50/50 border border-emerald-300/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-left animate-fade-in shadow-xs">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
                          <CheckCircle className="w-4 h-4" />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-charcoal-dark font-sans text-xs">
                            Account Connected: {user.name}
                          </span>
                          <span className="text-[11px] text-charcoal-light">
                            Your personalized crystal guidance will be sent to registered email: <strong className="text-emerald-800">{user.email}</strong>
                          </span>
                        </div>
                      </div>
                      <span className="text-[9px] uppercase font-bold tracking-wider text-emerald-800 bg-emerald-100/90 px-3 py-1 rounded-full border border-emerald-300 self-start sm:self-auto shrink-0">
                        ✓ Verified Account
                      </span>
                    </div>
                  ) : (
                    <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-charcoal-dark via-charcoal to-charcoal-dark text-white border border-gold/40 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4 animate-fade-in text-left">
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-full bg-gold/20 flex items-center justify-center text-gold shrink-0 border border-gold/40">
                          <Sparkles className="w-6 h-6 animate-pulse" />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <h4 className="font-serif font-bold text-sm text-gold">
                            Sign In Required for Horoscope Customisation
                          </h4>
                          <p className="text-[11px] text-cream-light/80 font-sans leading-relaxed max-w-md">
                            Please log in or register to submit your facial aura photo and receive your tailored gemstone recommendation sent directly to your registered email address.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <Link
                          to="/login?redirect=/shop?tab=customise"
                          className="bg-gold hover:bg-gold-dark text-charcoal-dark font-bold text-xs uppercase tracking-wider py-2.5 px-5 rounded-xl shadow transition-all cursor-pointer"
                        >
                          Sign In
                        </Link>
                        <Link
                          to="/register?redirect=/shop?tab=customise"
                          className="bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider py-2.5 px-4 rounded-xl border border-white/20 transition-all cursor-pointer"
                        >
                          Register
                        </Link>
                      </div>
                    </div>
                  )}

                  {uploadSuccess ? (
                    <div className="flex flex-col items-center justify-center text-center gap-3 py-8 bg-cream/20 rounded-2xl border border-gold/20 animate-fade-in">
                      <div className="w-14 h-14 rounded-full bg-gold/20 flex items-center justify-center border border-gold/40 mb-1">
                        <CheckCircle className="w-8 h-8 text-gold-dark" />
                      </div>
                      <h5 className="font-serif text-base font-bold text-charcoal-dark">Photo & Details Received Successfully!</h5>
                      <p className="text-xs text-charcoal-light leading-relaxed max-w-md font-sans">
                        Thank you, <strong>{custName || user?.name}</strong>! Our energy healers and manifestation coaches will analyze your facial vibration and energetic frequency. Your personalized crystal recommendation will be emailed to <strong>{user?.email}</strong>.
                      </p>
                      <button
                        onClick={() => setUploadSuccess(false)}
                        className="bg-gold hover:bg-gold-dark text-charcoal-dark font-bold text-[10px] uppercase tracking-wider py-2.5 px-6 rounded-xl mt-3 transition-colors shadow-sm"
                      >
                        Submit Another Photo Request
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleUploadSubmit} className="flex flex-col gap-5 font-sans text-xs text-charcoal text-left">
                      
                      {/* Select Desired Sacred Intention */}
                      <div className="flex flex-col gap-2">
                        <label className="font-bold text-charcoal-light uppercase tracking-wider text-[9px]">
                          Choose Your Primary Desired Intention / Goal *
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {[
                            { name: '7 Chakra Balance & Alignment', icon: '🌈' },
                            { name: 'Aries / Taurus / Gemini Zodiac Crystal', icon: '♈' },
                            { name: 'Manifestation (Amethyst)', icon: '🔮' },
                            { name: 'Abundance (Citrine+Pyrite)', icon: '💰' },
                            { name: 'Health & Vitality', icon: '🌿' },
                            { name: 'Protection & Grounding', icon: '🛡️' },
                            { name: 'Love & Inner Peace', icon: '💖' },
                            { name: 'Cleansing & Clarity', icon: '✨' },
                            { name: 'Courage & Focus (Tiger Eye)', icon: '🐯' },
                            { name: 'Wealth Magnet (Pyrite)', icon: '🪙' },
                            { name: 'General Harmony', icon: '☯️' }
                          ].map((item) => (
                            <button
                              key={item.name}
                              type="button"
                              onClick={() => setCustIntention(item.name)}
                              className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all ${
                                custIntention === item.name
                                  ? 'border-gold bg-gold/15 font-bold text-charcoal-dark shadow-xs'
                                  : 'border-cream-dark/50 bg-cream-light/30 hover:bg-cream-light/60 text-charcoal-light'
                              }`}
                            >
                              <span className="text-sm">{item.icon}</span>
                              <span className="text-[10px]">{item.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Photo Capture / Upload Section */}
                      <div className="flex flex-col gap-2">
                        <label className="font-bold text-charcoal-light uppercase tracking-wider text-[9px] flex items-center justify-between">
                          <span>Your Photo / Live Selfie *</span>
                          {selectedPhoto && <span className="text-emerald-600 font-bold flex items-center gap-1"><Check className="w-3 h-3" /> Ready for Aura Analysis</span>}
                        </label>

                        {/* If Photo already captured/selected */}
                        {photoPreview ? (
                          <div className="p-4 rounded-2xl bg-cream-light/40 border border-gold/40 flex flex-col sm:flex-row items-center gap-4 animate-fade-in">
                            <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-2 border-gold shadow-md shrink-0 bg-charcoal-dark">
                              <img src={photoPreview} alt="Selfie Preview" className="w-full h-full object-cover" />
                              <div className="absolute top-1 right-1 bg-gold text-charcoal-dark p-1 rounded-full shadow">
                                <Sparkles className="w-3 h-3" />
                              </div>
                            </div>
                            <div className="flex flex-col gap-2 flex-1 text-center sm:text-left">
                              <div>
                                <span className="text-xs font-bold text-charcoal-dark block">Photo Attached</span>
                                <span className="text-[10px] text-charcoal-light block">
                                  {selectedPhoto ? selectedPhoto.name : 'Live Camera Snapshot'} 
                                  {selectedPhoto?.size ? ` • ${(selectedPhoto.size / 1024).toFixed(1)} KB` : ''}
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                                <button
                                  type="button"
                                  onClick={() => {
                                    clearPhoto();
                                    startCamera();
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-gold/50 bg-gold/10 hover:bg-gold/20 text-gold-dark font-bold text-[9px] uppercase tracking-wider flex items-center gap-1 transition-colors"
                                >
                                  <Camera className="w-3 h-3" /> Retake Selfie
                                </button>
                                <label className="px-3 py-1.5 rounded-lg border border-cream-dark bg-white hover:bg-cream-light text-charcoal font-bold text-[9px] uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors">
                                  <UploadCloud className="w-3 h-3" /> Change Photo
                                  <input type="file" accept="image/*" onChange={handlePhotoFileChange} className="hidden" />
                                </label>
                                <button
                                  type="button"
                                  onClick={clearPhoto}
                                  className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-[9px] uppercase tracking-wider flex items-center gap-1 transition-colors"
                                >
                                  <X className="w-3 h-3" /> Remove
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : isCameraActive ? (
                          /* Live Camera Viewfinder */
                          <div className="rounded-2xl border-2 border-gold/50 bg-charcoal-dark/95 p-3 flex flex-col items-center gap-3 text-white relative overflow-hidden animate-fade-in">
                            <div className="relative w-full max-w-md aspect-video sm:aspect-[4/3] rounded-xl overflow-hidden bg-black flex items-center justify-center">
                              <video
                                ref={videoRef}
                                autoPlay
                                playsInline
                                muted
                                className={`w-full h-full object-cover ${cameraFacing === 'user' ? '-scale-x-100' : ''}`}
                              />
                              {/* Aura Alignment Face Guide Overlay */}
                              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                                <div className="w-36 h-48 sm:w-44 sm:h-56 rounded-full border-2 border-dashed border-gold/70 shadow-[0_0_20px_rgba(212,175,55,0.3)] animate-pulse flex items-end justify-center pb-2">
                                  <span className="text-[9px] text-gold font-bold uppercase tracking-wider bg-black/60 px-2 py-0.5 rounded-full backdrop-blur-sm">
                                    Align Face
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Camera Actions */}
                            <div className="flex items-center gap-3 w-full justify-center">
                              <button
                                type="button"
                                onClick={switchCameraFacing}
                                className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors flex items-center gap-1 text-[9px] font-bold uppercase"
                                title="Flip Camera"
                              >
                                <RefreshCw className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                disabled={isCapturing}
                                onClick={captureLiveSelfie}
                                className="bg-gradient-to-r from-gold to-gold-dark hover:from-gold-dark hover:to-gold text-charcoal-dark font-bold text-xs uppercase tracking-wider py-2.5 px-6 rounded-full flex items-center gap-2 shadow-lg transition-transform active:scale-95 disabled:opacity-50 cursor-pointer"
                              >
                                <Camera className="w-4 h-4" />
                                <span>{isCapturing ? 'Capturing...' : 'Capture Selfie'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={stopCamera}
                                className="p-2.5 rounded-full bg-white/10 hover:bg-red-500/20 text-white hover:text-red-300 transition-colors"
                                title="Close Camera"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                            
                            {/* Hidden canvas for snapshot rendering */}
                            <canvas ref={canvasRef} className="hidden" />
                          </div>
                        ) : (
                          /* Initial Choices: Live Selfie or Upload Photo */
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* Option 1: Live Selfie */}
                            <button
                              type="button"
                              onClick={() => startCamera('user')}
                              className="p-5 rounded-2xl border-2 border-gold/40 hover:border-gold bg-gradient-to-br from-gold/10 via-cream-light/30 to-gold/5 flex flex-col items-center text-center gap-2 transition-all duration-300 group hover:shadow-md cursor-pointer"
                            >
                              <div className="w-11 h-11 rounded-full bg-gold/20 flex items-center justify-center text-gold-dark group-hover:scale-110 transition-transform">
                                <Camera className="w-5 h-5" />
                              </div>
                              <div className="flex flex-col gap-0.5">
                                <span className="font-bold text-xs text-charcoal-dark font-serif flex items-center justify-center gap-1">
                                  Take Live Selfie <Sparkles className="w-3 h-3 text-gold" />
                                </span>
                                <span className="text-[10px] text-charcoal-light">
                                  Capture instantly using your webcam or phone camera
                                </span>
                              </div>
                            </button>

                            {/* Option 2: Upload Photo */}
                            <label className="p-5 rounded-2xl border-2 border-dashed border-cream-dark hover:border-gold bg-cream-light/30 hover:bg-cream-light/60 flex flex-col items-center text-center gap-2 transition-all duration-300 group cursor-pointer">
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handlePhotoFileChange}
                                className="hidden"
                              />
                              <div className="w-11 h-11 rounded-full bg-cream-dark/30 group-hover:bg-gold/20 flex items-center justify-center text-charcoal group-hover:text-gold-dark group-hover:scale-110 transition-all">
                                <UploadCloud className="w-5 h-5" />
                              </div>
                              <div className="flex flex-col gap-0.5">
                                <span className="font-bold text-xs text-charcoal-dark font-serif">
                                  Upload Your Photo
                                </span>
                                <span className="text-[10px] text-charcoal-light">
                                  Browse JPG, PNG, WEBP from your device
                                </span>
                              </div>
                            </label>
                          </div>
                        )}

                        {cameraError && (
                          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-[10px] text-red-600 flex items-center justify-between gap-2">
                            <span>{cameraError}</span>
                            <button
                              type="button"
                              onClick={() => setCameraError('')}
                              className="text-red-700 hover:text-red-900 font-bold"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Customer Details */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label className="font-bold text-charcoal-light uppercase tracking-wider text-[9px]">Your Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="Enter your full name"
                            value={custName}
                            onChange={(e) => setCustName(e.target.value)}
                            className="bg-cream-light/60 border border-cream-dark rounded-xl py-2.5 px-3 focus:outline-none focus:border-gold transition-colors text-xs"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="font-bold text-charcoal-light uppercase tracking-wider text-[9px]">WhatsApp / Contact Number *</label>
                          <input
                            type="tel"
                            required
                            placeholder="10-digit mobile or WhatsApp"
                            value={custContact}
                            onChange={(e) => setCustContact(e.target.value)}
                            className="bg-cream-light/60 border border-cream-dark rounded-xl py-2.5 px-3 focus:outline-none focus:border-gold transition-colors text-xs"
                          />
                        </div>
                      </div>

                      {/* Birth Details with Auto Zodiac Detection */}
                      <div className="flex flex-col gap-2.5 pt-2 border-t border-cream-dark/40">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-charcoal-light uppercase tracking-wider text-[9px]">
                            Astrological Birth Coordinates (Auto-Detects Your Sun Sign)
                          </span>
                          {autoDetectedZodiac ? (
                            <span className="text-[10px] text-emerald-800 bg-emerald-100 font-bold px-2.5 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1 shadow-xs animate-pulse">
                              ✨ Auto-Detected Sign: <strong>{autoDetectedZodiac}</strong> ({selectedZodiac.dates})
                            </span>
                          ) : (
                            <span className="text-[9px] text-gold-dark font-medium">Selected Zodiac: {selectedZodiac.name} ({selectedZodiac.dates})</span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-charcoal-light font-medium flex items-center justify-between">
                              <span>Birth Date *</span>
                              <span className="text-[8px] text-gold-dark font-bold">Auto-Selects Sign</span>
                            </label>
                            <input
                              type="date"
                              required
                              value={birthDate}
                              onChange={(e) => handleBirthDateChange(e.target.value)}
                              className="bg-cream-light/60 border border-cream-dark rounded-xl py-2 px-3 focus:outline-none focus:border-gold transition-colors text-xs"
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-charcoal-light font-medium">Birth Time</label>
                            <input
                              type="time"
                              value={birthTime}
                              onChange={(e) => setBirthTime(e.target.value)}
                              className="bg-cream-light/60 border border-cream-dark rounded-xl py-2 px-3 focus:outline-none focus:border-gold transition-colors text-xs"
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-charcoal-light font-medium">Birth Place</label>
                            <input
                              type="text"
                              placeholder="City, State, Country"
                              value={birthPlace}
                              onChange={(e) => setBirthPlace(e.target.value)}
                              className="bg-cream-light/60 border border-cream-dark rounded-xl py-2 px-3 focus:outline-none focus:border-gold transition-colors text-xs"
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={uploadSubmitting}
                        className="w-full bg-gold hover:bg-gold-dark text-charcoal-dark font-bold py-3 rounded-xl transition-all duration-300 shadow-md flex items-center justify-center gap-2 uppercase tracking-wider disabled:opacity-50 text-xs mt-1 cursor-pointer"
                      >
                        {uploadSubmitting ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-2 border-charcoal-dark border-t-transparent" />
                            <span>Analyzing Aura & Submitting...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" />
                            <span>{user ? 'Submit Photo for Aura & Horoscope Recommendation' : 'Sign In & Submit Customization Request'}</span>
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </div>

                {/* Live Recommended Products list */}
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between border-b border-cream-dark/50 pb-2">
                    <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-charcoal-dark">
                      Recommended Crystals & Bracelets for {selectedZodiac.name} {selectedIntentionFilter !== 'All' ? `(${selectedIntentionFilter})` : ''}
                    </h4>
                    <span className="text-[10px] text-gold-dark font-medium">
                      {getRecommendedProducts().length} items matched
                    </span>
                  </div>
                  {loadingCustomise ? (
                    <div className="py-12 text-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gold mx-auto"></div>
                      <p className="text-xs text-charcoal-light mt-3">Scanning active inventory...</p>
                    </div>
                  ) : getRecommendedProducts().length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                      {getRecommendedProducts().map((product) => (
                        <div key={product._id} className="glass rounded-2xl overflow-hidden border border-cream-dark/45 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col h-full bg-white/75 group">
                          {/* Image container */}
                          <Link to={`/product/${product._id}`} className="relative h-44 sm:h-52 w-full bg-cream overflow-hidden block">
                            <img 
                              src={product.images && product.images[0] ? getImageUrl(product.images[0], { thumb: true }) : "https://images.unsplash.com/photo-1615627121117-e3278bc8b1db?auto=format&fit=crop&w=400&q=80"} 
                              alt={product.name} 
                              loading="lazy"
                              decoding="async"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = "https://images.unsplash.com/photo-1615627121117-e3278bc8b1db?auto=format&fit=crop&w=400&q=80";
                              }}
                              className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500" 
                            />
                            <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm text-gold-dark text-[9px] font-bold uppercase tracking-wider py-1 px-2.5 rounded-full border border-cream-dark/50 shadow-xs">
                              {product.category || 'Crystals'}
                            </span>
                          </Link>

                          {/* Info */}
                          <div className="p-4 flex flex-col flex-grow gap-2 text-left">
                            <Link to={`/product/${product._id}`} className="font-serif text-sm font-bold text-charcoal-dark hover:text-gold transition-colors line-clamp-1 block">
                              {product.name}
                            </Link>
                            <p className="text-[11px] text-charcoal-light leading-relaxed line-clamp-2 font-sans flex-grow">
                              {product.description}
                            </p>
                            <div className="flex items-center justify-between border-t border-cream-dark/35 pt-3 mt-auto">
                              {(() => {
                                const isZodiac = product.name && product.name.toLowerCase().includes('zodiac');
                                const isBoat = product.name && product.name.toLowerCase().includes('boat');
                                const sellingPrice = product.pricing || (isBoat ? 475 : (isZodiac ? 1555 : 999));
                                const origPrice = product.originalPrice || (isZodiac ? 1999 : null);
                                const hasDisc = origPrice && Number(origPrice) > Number(sellingPrice);
                                const discPct = hasDisc ? Math.round(((Number(origPrice) - Number(sellingPrice)) / Number(origPrice)) * 100) : 0;
                                return (
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-serif font-bold text-gold-dark text-sm sm:text-base">
                                      ₹{sellingPrice}
                                    </span>
                                    {hasDisc && (
                                      <>
                                        <span className="font-serif text-xs text-charcoal-light line-through decoration-red-400">
                                          ₹{origPrice}
                                        </span>
                                        <span className="text-[9px] font-bold uppercase text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
                                          {discPct}% OFF
                                        </span>
                                      </>
                                    )}
                                  </div>
                                );
                              })()}
                              
                              <button
                                onClick={() => handleQuickAdd(product)}
                                className={`font-bold text-[9px] uppercase tracking-wider py-1.5 px-3.5 rounded-xl shadow-xs transition-all duration-300 cursor-pointer flex items-center gap-1 ${
                                  addedProductId === product._id
                                    ? 'bg-emerald-600 text-white scale-105'
                                    : 'bg-gold hover:bg-gold-dark text-charcoal-dark'
                                }`}
                              >
                                {addedProductId === product._id ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Added</span>
                                  </>
                                ) : (
                                  <span>Add to Cart</span>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-12 text-center glass rounded-2xl">
                      <p className="text-xs text-charcoal-light">No crystals or bracelets currently match the active filter. Try selecting &quot;All Sacred Crystals&quot;.</p>
                    </div>
                  )}
                </div>

              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Cart & Checkout */}
        {activeTab === 'cart' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 text-left">
            
            {/* Cart Items list */}
            <div className="lg:col-span-2 flex flex-col gap-4">
              <h3 className="font-serif text-lg font-bold text-charcoal-dark uppercase tracking-wider">
                Shopping Cart
              </h3>
              
              {checkoutSuccess ? (
                /* Checkout Success Banner */
                <div className="glass p-8 rounded-2xl flex flex-col items-center justify-center text-center gap-4 border border-sage/40">
                  <CheckCircle className="w-12 h-12 text-sage animate-pulse-subtle" />
                  <h4 className="font-serif text-lg font-bold text-charcoal-dark">
                    Order Placed Successfully!
                  </h4>
                  <p className="text-xs text-charcoal-light leading-relaxed max-w-md">
                    Thank you for your purchase! Your manual payment checkout request has been logged successfully. Once our team verifies your receipt screenshot, we will confirm the order and dispatch your spiritual items. You can view progress in your Order History.
                  </p>
                  <button
                    onClick={() => {
                      setCheckoutSuccess(false);
                      setSearchParams({ tab: 'orders' });
                    }}
                    className="bg-sage hover:bg-sage-dark text-white text-xs font-bold py-2.5 px-8 rounded-xl shadow-sm transition-all duration-300 mt-2 font-sans"
                  >
                    View My Orders
                  </button>
                </div>
              ) : cart.length > 0 ? (
                <div className="flex flex-col gap-4">
                  {cart.map((item) => (
                    <div key={item.product._id} className="glass p-4 rounded-xl flex items-center justify-between gap-4 border border-cream-dark/40 font-sans text-xs text-charcoal">
                      <div className="w-14 h-14 rounded-lg bg-cream overflow-hidden shrink-0">
                        <img 
                          src={item.product.images && item.product.images[0] ? getImageUrl(item.product.images[0], { thumb: true }) : ""} 
                          alt={item.product.name} 
                          className="w-full h-full object-cover" 
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-serif font-bold text-charcoal-dark truncate">{item.product.name}</h4>
                        <p className="text-[10px] text-sage">{item.product.category}</p>
                        <p className="font-semibold text-gold-dark mt-0.5">₹{item.product.pricing}</p>
                      </div>
                      
                      {/* Quantities */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateQuantity(item.product._id, item.quantity - 1)}
                          className="p-1 rounded-md bg-cream hover:bg-cream-dark focus:outline-none"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-bold w-6 text-center">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.product._id, item.quantity + 1)}
                          className="p-1 rounded-md bg-cream hover:bg-cream-dark focus:outline-none"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Remove Button */}
                      <button
                        onClick={() => removeFromCart(item.product._id)}
                        className="p-1.5 text-red-500 hover:text-red-700 transition-colors focus:outline-none"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-16 text-center glass rounded-2xl">
                  <p className="text-xs text-charcoal-light">Your shopping cart is currently empty.</p>
                  <button
                    onClick={() => setSearchParams({ tab: 'shop' })}
                    className="text-xs font-bold text-sage hover:text-gold uppercase tracking-wider mt-4"
                  >
                    Go Back Shopping
                  </button>
                </div>
              )}
            </div>

            {/* Cart Summary & Checkout Form */}
            {cart.length > 0 && !checkoutSuccess && (
              <div className="flex flex-col gap-6">
                
                {/* Checkout Summary Box */}
                <div className="glass p-5 rounded-2xl border border-cream-dark/50 flex flex-col gap-4 text-xs font-sans text-charcoal">
                  <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-charcoal-dark border-b border-cream-dark pb-2">
                    Order Summary
                  </h4>
                  <div className="flex justify-between items-center text-charcoal-light">
                    <span>Total Items</span>
                    <span className="font-bold">{getCartCount()}</span>
                  </div>
                  <div className="flex justify-between items-center text-charcoal-light border-b border-cream-dark pb-3">
                    <span>Shipping</span>
                    <span className="text-sage font-semibold uppercase">Free Shipping</span>
                  </div>
                  <div className="flex justify-between items-center pt-2">
                    <span className="font-medium">Order Total</span>
                    <span className="font-serif font-bold text-gold-dark text-base">₹{getCartTotal()}</span>
                  </div>

                  {!checkoutActive && (
                    <button
                      onClick={() => setCheckoutActive(true)}
                      className="w-full bg-sage hover:bg-sage-dark text-white font-bold py-3 rounded-xl transition-all duration-300 shadow-sm text-center uppercase tracking-wider flex items-center justify-center gap-2 mt-2"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>Proceed to Checkout</span>
                    </button>
                  )}
                </div>

                {/* Checkout Fields (Active Mode) */}
                {checkoutActive && (
                  <div className="glass p-5 rounded-2xl border border-cream-dark/50 flex flex-col gap-3 font-sans text-xs text-charcoal animate-slide-up">
                    <h4 className="font-serif text-sm font-bold uppercase tracking-wider text-charcoal-dark border-b border-cream-dark pb-2 mb-2">
                      Delivery & Contact Details
                    </h4>

                    {/* Customer Name, Phone & Optional Email */}
                    <div className="flex flex-col gap-3 text-left">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-charcoal-light uppercase">
                            First Name <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Priya"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 text-charcoal focus:outline-none focus:border-sage transition-all text-xs"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-charcoal-light uppercase">
                            Second Name / Surname
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Verma"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 text-charcoal focus:outline-none focus:border-sage transition-all text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-charcoal-light uppercase">
                            Phone Number <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="tel"
                            required
                            placeholder="10-digit mobile number"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 text-charcoal focus:outline-none focus:border-sage transition-all text-xs"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-charcoal-light uppercase">
                            Email Address <span className="text-charcoal-light/70 font-normal lowercase">(optional)</span>
                          </label>
                          <input
                            type="email"
                            placeholder="name@example.com (optional)"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 text-charcoal focus:outline-none focus:border-sage transition-all text-xs"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 mt-0.5">
                        <label className="text-[10px] font-bold text-charcoal-light uppercase">
                          Street Address <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="House/Flat No, Apartment, Street name"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 text-charcoal focus:outline-none focus:border-sage transition-all text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-charcoal-light uppercase">
                            City <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. New Delhi"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 text-charcoal focus:outline-none focus:border-sage transition-all text-xs"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-charcoal-light uppercase">
                            State <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Delhi"
                            value={stateName}
                            onChange={(e) => setStateName(e.target.value)}
                            className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 text-charcoal focus:outline-none focus:border-sage transition-all text-xs"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-charcoal-light uppercase">
                            Postal Code <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. 110016"
                            value={postalCode}
                            onChange={(e) => setPostalCode(e.target.value)}
                            className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 text-charcoal focus:outline-none focus:border-sage transition-all text-xs"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-charcoal-light uppercase">Country</label>
                          <input
                            type="text"
                            required
                            placeholder="India"
                            value={country}
                            onChange={(e) => setCountry(e.target.value)}
                            className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 text-charcoal focus:outline-none text-xs"
                          />
                        </div>
                      </div>
                    </div>

                      {/* Payment Method Selector */}
                      <div className="flex rounded-xl p-1 bg-cream border border-cream-dark/60 gap-1 mt-2">
                        <button
                          type="button"
                          onClick={() => setCheckoutPaymentMethod('razorpay')}
                          className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                            checkoutPaymentMethod === 'razorpay'
                              ? 'bg-sage text-white shadow-xs'
                              : 'text-charcoal hover:bg-cream-light'
                          }`}
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>Instant Online (Bank / UPI)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCheckoutPaymentMethod('upi_qr')}
                          className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                            checkoutPaymentMethod === 'upi_qr'
                              ? 'bg-sage text-white shadow-xs'
                              : 'text-charcoal hover:bg-cream-light'
                          }`}
                        >
                          <Landmark className="w-3.5 h-3.5" />
                          <span>Direct Bank / QR Transfer</span>
                        </button>
                      </div>

                      {checkoutPaymentMethod === 'razorpay' ? (
                        /* Online Razorpay Flow */
                        <div className="flex flex-col gap-3 mt-1">
                          <div className="bg-cream-light/60 border border-cream-dark/60 p-3.5 rounded-xl flex flex-col gap-2.5">
                            <div className="flex items-center gap-2 text-sage font-bold text-xs">
                              <ShieldCheck className="w-4 h-4 text-sage" />
                              <span>Razorpay Secure Online Payment</span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-[10px] text-charcoal">
                              <div className="bg-white/80 border border-cream-dark/60 rounded-lg p-2 flex items-center gap-2">
                                <Landmark className="w-4 h-4 text-sage shrink-0" />
                                <div>
                                  <p className="font-bold text-[10px] text-charcoal-dark">Direct Bank NetBanking</p>
                                  <p className="text-[9px] text-charcoal-light">SBI, HDFC, ICICI, Axis & 50+ Banks</p>
                                </div>
                              </div>
                              <div className="bg-white/80 border border-cream-dark/60 rounded-lg p-2 flex items-center gap-2">
                                <Smartphone className="w-4 h-4 text-sage shrink-0" />
                                <div>
                                  <p className="font-bold text-[10px] text-charcoal-dark">Direct Bank UPI</p>
                                  <p className="text-[9px] text-charcoal-light">GPay, PhonePe, Paytm, BHIM</p>
                                </div>
                              </div>
                            </div>

                            <p className="text-[11px] text-charcoal-light leading-relaxed">
                              Pay instantly via Direct Bank NetBanking, UPI (GPay, PhonePe, Paytm), Cards, or Wallets. Your order will be confirmed immediately!
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={checkoutLoading}
                            onClick={handleRazorpayCheckout}
                            className="w-full bg-gold hover:bg-gold-dark text-charcoal-dark border border-gold-dark/20 font-bold py-3 rounded-xl transition-all duration-300 shadow-sm flex items-center justify-center gap-2 mt-1 uppercase tracking-wider text-[10px]"
                          >
                            {checkoutLoading ? <Compass className="w-4 h-4 animate-spin text-charcoal-dark" /> : <Zap className="w-4 h-4" />}
                            <span>{checkoutLoading ? 'Opening Gateway...' : `Pay ₹${getCartTotal()} via Bank / UPI`}</span>
                          </button>
                        </div>
                      ) : (
                        /* Bank Transfer & UPI Manual Form */
                        <form onSubmit={handleCheckoutSubmit} className="flex flex-col gap-3">
                          {/* Sub-toggle between Direct Bank Details and UPI QR */}
                          <div className="flex bg-cream/70 rounded-lg p-0.5 border border-cream-dark/50 gap-1 text-[11px] mt-1">
                            <button
                              type="button"
                              onClick={() => setManualPayType('bank')}
                              className={`flex-1 py-1.5 px-2 rounded-md font-bold transition-all flex items-center justify-center gap-1.5 ${
                                manualPayType === 'bank'
                                  ? 'bg-white text-sage-dark shadow-xs border border-cream-dark/40'
                                  : 'text-charcoal-light hover:text-charcoal'
                              }`}
                            >
                              <Landmark className="w-3.5 h-3.5" />
                              <span>Direct Bank Details</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setManualPayType('qr')}
                              className={`flex-1 py-1.5 px-2 rounded-md font-bold transition-all flex items-center justify-center gap-1.5 ${
                                manualPayType === 'qr'
                                  ? 'bg-white text-sage-dark shadow-xs border border-cream-dark/40'
                                  : 'text-charcoal-light hover:text-charcoal'
                              }`}
                            >
                              <Smartphone className="w-3.5 h-3.5" />
                              <span>Scan UPI QR Code</span>
                            </button>
                          </div>

                          {manualPayType === 'bank' ? (
                            <div className="bg-cream-light/70 border border-cream-dark/60 p-3 rounded-xl flex flex-col gap-2 text-xs">
                              <div className="flex items-center justify-between border-b border-cream-dark/40 pb-1.5">
                                <span className="text-[10px] uppercase font-bold text-charcoal-light">Beneficiary Name</span>
                                <strong className="text-charcoal-dark">Sonali Bhasin Kumar</strong>
                              </div>
                              <div className="flex items-center justify-between border-b border-cream-dark/40 pb-1.5">
                                <span className="text-[10px] uppercase font-bold text-charcoal-light">Bank Name</span>
                                <strong className="text-charcoal-dark font-semibold">Axis Bank</strong>
                              </div>
                              <div className="flex items-center justify-between bg-white/80 p-2 rounded-lg border border-cream-dark/40">
                                <div>
                                  <span className="text-[9px] uppercase font-bold text-charcoal-light block">Direct Axis Bank UPI ID</span>
                                  <strong className="font-mono text-gold-dark select-all text-xs">sonalibhasinkumar@ptaxis</strong>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText('sonalibhasinkumar@ptaxis');
                                    setCopiedUpi(true);
                                    setTimeout(() => setCopiedUpi(false), 2000);
                                  }}
                                  className="bg-cream hover:bg-cream-dark border border-cream-dark text-charcoal-dark text-[10px] font-bold py-1 px-2.5 rounded-lg flex items-center gap-1 transition-all"
                                >
                                  {copiedUpi ? <Check className="w-3 h-3 text-sage" /> : <Copy className="w-3 h-3" />}
                                  <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                              <div className="flex justify-between items-center pt-1 border-t border-cream-dark/40">
                                <span className="text-charcoal-light text-[10px]">Order Total:</span>
                                <strong className="font-serif text-sm text-gold-dark">₹{getCartTotal()}</strong>
                              </div>
                              <p className="text-[10px] text-charcoal-light leading-relaxed">
                                Transfer directly using your Bank App (Axis Mobile, SBI YONO, HDFC, iMobile, etc.) or any UPI app to this Axis Bank ID. Then enter your 12-digit UTR/Reference ID below.
                              </p>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center gap-2">
                              <div className="flex justify-center py-2 bg-white/40 rounded-xl border border-cream-dark/40 max-w-[150px] mx-auto">
                                <img 
                                  src={getImageUrl('/uploads/default_upi_qr.jpg')} 
                                  alt="Payment QR Code" 
                                  className="w-32 h-32 object-contain"
                                />
                              </div>
                              <div className="flex items-center justify-between w-full max-w-[240px] bg-white/80 px-2.5 py-1.5 rounded-lg border border-cream-dark/40 text-xs">
                                <span className="font-mono text-gold-dark text-[11px] truncate">sonalibhasinkumar@ptaxis</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText('sonalibhasinkumar@ptaxis');
                                    setCopiedUpi(true);
                                    setTimeout(() => setCopiedUpi(false), 2000);
                                  }}
                                  className="text-[10px] font-bold text-charcoal hover:text-gold-dark ml-2 shrink-0 flex items-center gap-1"
                                >
                                  {copiedUpi ? <Check className="w-3 h-3 text-sage" /> : <Copy className="w-3 h-3" />}
                                  <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold text-charcoal-light uppercase">Bank UTR / Transaction Reference ID</label>
                            <input
                              type="text"
                              required
                              placeholder="Enter 12-digit bank UTR or transaction ID"
                              value={transactionId}
                              onChange={(e) => setTransactionId(e.target.value)}
                              className="bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3 text-charcoal focus:outline-none focus:border-sage transition-all"
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold text-charcoal-light uppercase">Upload Transfer Receipt Screenshot</label>
                            <div className="flex items-center gap-3">
                              <label className="flex-1 flex flex-col items-center justify-center border border-dashed border-cream-dark/60 rounded-xl py-2 px-3 bg-cream-light hover:bg-cream cursor-pointer transition-colors duration-200">
                                <UploadCloud className="w-4 h-4 text-gold-dark mb-1" />
                                <span className="text-[9px] text-charcoal-light">
                                  {screenshot ? screenshot.name : 'Choose receipt image'}
                                </span>
                                <input 
                                  type="file" 
                                  required
                                  accept="image/*" 
                                  onChange={(e) => {
                                    const file = e.target.files[0];
                                    if (file) {
                                      setScreenshot(file);
                                      setScreenshotPreview(URL.createObjectURL(file));
                                    }
                                  }}
                                  className="hidden" 
                                />
                              </label>
                              {screenshotPreview && (
                                <div className="w-10 h-10 rounded-lg overflow-hidden border border-cream-dark shrink-0">
                                  <img src={screenshotPreview} alt="Receipt preview" className="w-full h-full object-cover" />
                                </div>
                              )}
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={checkoutLoading}
                            className="w-full bg-gold hover:bg-gold-dark text-charcoal-dark border border-gold-dark/20 font-bold py-3 rounded-xl transition-all duration-300 shadow-sm flex items-center justify-center gap-2 mt-2 uppercase tracking-wider text-[10px]"
                          >
                            {checkoutLoading && <Compass className="w-4 h-4 animate-spin text-charcoal-dark" />}
                            <span>{checkoutLoading ? 'Submitting...' : 'Submit Bank Verification'}</span>
                          </button>
                        </form>
                      )}
                    </div>
                  )}

              </div>
            )}
          </div>
        )}

        {/* Tab 3: Wishlist */}
        {activeTab === 'wishlist' && (
          <div className="flex flex-col gap-4 text-left">
            <h3 className="font-serif text-lg font-bold text-charcoal-dark uppercase tracking-wider">
              My Wishlist
            </h3>
            {wishlist.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
                {wishlist.map((product) => (
                  <div key={product._id} className="glass rounded-2xl overflow-hidden flex flex-col p-4 shadow-sm border border-cream-dark/40 relative">
                    <button
                      onClick={() => toggleWishlist(product)}
                      className="absolute top-6 right-6 z-10 p-1.5 rounded-full bg-lavender text-charcoal-dark border border-lavender-dark shadow-sm"
                    >
                      <Heart className="w-3.5 h-3.5 fill-current" />
                    </button>
                    <div className="h-40 bg-cream rounded-xl overflow-hidden mb-3">
                      <img 
                        src={product.images && product.images[0] ? getImageUrl(product.images[0], { thumb: true }) : "https://images.unsplash.com/photo-1615627121117-e3278bc8b1db?auto=format&fit=crop&w=400&q=80"} 
                        alt={product.name} 
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "https://images.unsplash.com/photo-1615627121117-e3278bc8b1db?auto=format&fit=crop&w=400&q=80";
                        }}
                        className="w-full h-full object-cover" 
                      />
                    </div>
                    <div className="flex flex-col text-left gap-1 flex-1 font-sans text-xs">
                      <span className="text-[9px] uppercase tracking-widest text-sage font-bold">{product.category}</span>
                      <h4 className="font-serif font-bold text-charcoal-dark truncate">{product.name}</h4>
                      <p className="font-bold text-gold-dark mt-1">
                        ₹{product.pricing || (product.name && product.name.toLowerCase().includes('boat') ? 475 : 375)}
                      </p>
                      <button
                        onClick={() => handleQuickAdd(product)}
                        className={`font-bold py-2 rounded-xl transition-all duration-200 text-[10px] uppercase tracking-wider mt-3 flex items-center justify-center gap-1 cursor-pointer ${
                          addedProductId === product._id
                            ? 'bg-emerald-600 text-white scale-102'
                            : 'bg-sage hover:bg-sage-dark text-white'
                        }`}
                      >
                        {addedProductId === product._id ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Moved to Cart!</span>
                          </>
                        ) : (
                          <span>Move to Cart</span>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-16 text-center glass rounded-2xl">
                <p className="text-xs text-charcoal-light">Your wishlist is currently empty.</p>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Order History */}
        {activeTab === 'orders' && (
          <div className="flex flex-col gap-6 text-left">
            <h3 className="font-serif text-lg font-bold text-charcoal-dark uppercase tracking-wider">
              Order History
            </h3>
            
            {loadingOrders ? (
              <div className="shimmer h-40 rounded-2xl"></div>
            ) : myOrders.length > 0 ? (
              <div className="flex flex-col gap-5">
                {myOrders.map((order) => (
                  <div key={order._id} className="glass p-5 rounded-2xl border border-cream-dark/50 flex flex-col gap-4 font-sans text-xs text-charcoal">
                    <div className="flex flex-wrap justify-between items-center gap-3 border-b border-cream-dark/65 pb-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[10px] text-charcoal-light uppercase">Order ID</span>
                        <span className="font-mono font-bold text-charcoal-dark truncate">{order.orderId}</span>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[10px] text-charcoal-light uppercase">Date Placed</span>
                        <span>{new Date(order.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[10px] text-charcoal-light uppercase">Total Amount</span>
                        <span className="font-serif font-bold text-gold-dark">₹{order.totalAmount}</span>
                      </div>
                      <div className="flex gap-2">
                        <span className={`px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                          order.paymentStatus === 'paid' ? 'bg-sage/10 text-sage' : 'bg-red-500/10 text-red-600'
                        }`}>
                          Payment: {order.paymentStatus}
                        </span>
                        <span className="bg-cream-dark/50 text-charcoal-light px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider">
                          Status: {order.status}
                        </span>
                      </div>
                    </div>

                    {/* Order Items list */}
                    <div className="flex flex-col gap-3">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center gap-4">
                          <div className="flex items-center gap-2">
                            {item.product && (
                              <div className="w-10 h-10 rounded bg-cream overflow-hidden shrink-0">
                                <img src={item.product.images?.[0] ? getImageUrl(item.product.images[0], { thumb: true }) : ""} alt={item.name} className="w-full h-full object-cover" />
                              </div>
                            )}
                            <div>
                              <p className="font-bold text-charcoal-dark">{item.product?.name || item.name}</p>
                              <p className="text-[10px] text-charcoal-light">Qty: {item.quantity}</p>
                            </div>
                          </div>
                          <span className="font-semibold text-charcoal-light">₹{item.price * item.quantity}</span>
                        </div>
                      ))}
                    </div>

                  </div>
                ))}
              </div>
            ) : (
              <div className="py-16 text-center glass rounded-2xl">
                <p className="text-xs text-charcoal-light">You have not placed any orders yet.</p>
              </div>
            )}
          </div>
        )}

      {/* Quick Duo Candle Color Picker Modal */}
      {duoModalProduct && duoModalSecondCandle && (
        <div className="fixed inset-0 z-50 bg-charcoal/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl p-5 sm:p-6 flex flex-col gap-4 relative animate-scale-in text-left">
            <button
              onClick={() => setDuoModalProduct(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-cream transition-colors text-charcoal-light hover:text-charcoal"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-700 font-sans block">
                Diwali Special Combo
              </span>
              <h3 className="font-serif text-lg font-bold text-charcoal-dark leading-tight mt-0.5">
                Buy Any 2 Candle Colors for ₹999!
              </h3>
              <p className="text-xs text-charcoal-light mt-1">
                Mix and match any 2 colors from our artisanal small floral collection (Save ₹111).
              </p>
            </div>

            {/* Duo Visual Preview: Color 1 + Color 2 */}
            <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 flex items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex items-center -space-x-2 shrink-0">
                  <img
                    src={getImageUrl(duoModalProduct.images?.[0])}
                    alt={duoModalProduct.name}
                    className="w-12 h-12 object-cover rounded-xl border-2 border-white shadow-xs"
                  />
                  <img
                    src={getImageUrl(duoModalSecondCandle.image)}
                    alt={duoModalSecondCandle.name}
                    className="w-12 h-12 object-cover rounded-xl border-2 border-amber-500 shadow-xs animate-scale-in"
                  />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">
                    Pairing Preview
                  </span>
                  <span className="font-serif text-xs font-bold text-charcoal-dark truncate">
                    {getDiwaliCandleInfo(duoModalProduct.name)?.name || duoModalProduct.name} + {duoModalSecondCandle.name}
                  </span>
                  <span className="text-[10px] text-charcoal-light truncate">
                    {getDiwaliCandleInfo(duoModalProduct.name)?.colorName} &amp; {duoModalSecondCandle.colorName}
                  </span>
                </div>
              </div>
              <span className="font-serif font-bold text-sm text-amber-950 shrink-0">₹999</span>
            </div>

            {/* Candle 2 (Choose from Palette) */}
            <div className="flex flex-col gap-2">
              <span className="font-sans text-xs font-semibold text-charcoal-dark">
                Choose Color 2:
              </span>
              <div className="grid grid-cols-2 gap-2">
                {DIWALI_DUO_CANDLES.map((c) => {
                  const isSelected = duoModalSecondCandle.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setDuoModalSecondCandle(c)}
                      className={`flex items-center gap-2 p-2 rounded-xl text-left transition-all ${
                        isSelected
                          ? 'bg-amber-50 ring-2 ring-amber-500 text-charcoal-dark shadow-xs'
                          : 'bg-cream/25 hover:bg-cream/60 text-charcoal'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full shrink-0 border border-white shadow-2xs"
                        style={{ backgroundColor: c.colorHex }}
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="text-[11px] font-bold font-serif truncate">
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

            {/* Price & Actions */}
            <div className="pt-3 border-t border-cream-dark/50 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-charcoal-light block">Combo Price</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-serif text-lg font-bold text-charcoal-dark">₹999</span>
                    <span className="font-serif text-xs text-charcoal-light line-through decoration-red-400">₹1,110</span>
                    <span className="text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded">Save ₹111</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const candle1 = getDiwaliCandleInfo(duoModalProduct.name);
                    const candle2 = duoModalSecondCandle;
                    addToCart({
                      ...duoModalProduct,
                      _id: `${duoModalProduct._id}_duo_${candle2.id}`,
                      name: `Candle Duo: ${candle1?.name || duoModalProduct.name} + ${candle2.name}`,
                      pricing: 999,
                      originalPrice: 1110,
                      isDuoOffer: true,
                      selectedColors: [
                        `${candle1?.name || duoModalProduct.name} (${candle1?.colorName || ''})`,
                        `${candle2.name} (${candle2.colorName})`
                      ]
                    }, 1);
                    setDuoModalProduct(null);
                    alert(`Candle Duo (${candle1?.name || duoModalProduct.name} + ${candle2.name}) added to cart for ₹999!`);
                  }}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs uppercase tracking-wider py-2.5 px-4 rounded-xl shadow-xs transition-colors"
                >
                  Add Duo @ ₹999
                </button>
              </div>

              <div className="flex justify-between items-center text-[10px] text-charcoal-light pt-1">
                <span>Want only 1 candle?</span>
                <button
                  type="button"
                  onClick={() => {
                    addToCart(duoModalProduct, 1);
                    setDuoModalProduct(null);
                    alert(`1x ${duoModalProduct.name} added to cart for ₹555.`);
                  }}
                  className="text-amber-700 hover:underline font-bold"
                >
                  Add Single Candle (₹555)
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      </div>
    </div>
  );
};

export default Shop;
