import React, { useState, useEffect, useContext, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  BookOpen, Printer, ShoppingBag, ArrowRight, Sparkles, Check, Search, ExternalLink
} from 'lucide-react';
import { CartContext } from '../context/CartContext';
import getImageUrl from '../utils/imageUrl';

const CATALOGUE_SECTIONS = [
  {
    id: 'camphor',
    title: "Camphor Bottles, Cones & Pouches",
    subtitle: "Pure sacred Bhimseni camphor blends for energy clearing, aura protection & abundance rituals.",
    match: (p) => p.category === 'Healing Camphor',
    badgeFn: (p) => {
      const n = (p.name || '').toLowerCase();
      if (n.includes('cone')) return 'Camphor Cone';
      if (n.includes('pouch')) return 'Camphor Pouch';
      return 'Camphor Bottle';
    }
  },
  {
    id: 'wax-tablets',
    title: "Handcrafted Wax Tablets",
    subtitle: "Aromatic botanical soy & beeswax tablets for wardrobes, altars, cars, and calm spaces.",
    match: (p) => p.category === 'Wax Tablets',
    badgeFn: () => 'Wax Tablet'
  },
  {
    id: 'candles',
    title: "Intention Candles & Boat Candles",
    subtitle: "Consecrated soy jar candles (₹375) and multi-wick wooden boat candles (₹475).",
    match: (p) => p.category === 'Candles',
    badgeFn: (p) => (p.name || '').toLowerCase().includes('boat') ? 'Boat Candle' : 'Intention Candle'
  },
  {
    id: 'bath-salts',
    title: "Crystal-Infused Bath Salts",
    subtitle: "Mineral-rich Himalayan & Epsom salt blends (₹350 Packs & ₹450 Glass Jars) for energetic detox.",
    match: (p) => p.category === 'Bath Salts' && !(p.name || '').toLowerCase().includes('pocha'),
    badgeFn: (p) => (p.name || '').toLowerCase().includes('jar') ? 'Glass Jar' : 'Bath Salt'
  },
  {
    id: 'pocha-salt',
    title: "Ascension Pocha Salt",
    subtitle: "Consecrated floor-cleansing sacred salt to remove stagnant energy & negativity from homes and offices.",
    match: (p) => (p.name || '').toLowerCase().includes('pocha'),
    badgeFn: () => 'Floor Cleansing Salt'
  },
  {
    id: 'oils',
    title: "Sacred Healing Oils",
    subtitle: "Pure botanical & crystal-charged anointing oils for intention setting, meditation & daily calm.",
    match: (p) => p.category === 'Healing Oils',
    badgeFn: () => 'Healing Oil'
  },
  {
    id: 'sage-leaves',
    title: "Sacred White Sage Leaves",
    subtitle: "Authentic dried White Sage smudge bundles for home purification, aura clearing & ritual cleansing.",
    match: (p) => p.category === 'Sage Leaves' || (p.name || '').toLowerCase().includes('sage'),
    badgeFn: () => 'Sage Bundle'
  }
];

const getShortTagline = (desc = '') => {
  if (!desc) return '';
  const match = desc.match(/Tagline:\s*(.+)/i);
  if (match && match[1]) return match[1].trim();
  const firstLine = desc.split('\n').find(l => l.trim().length > 10);
  return firstLine ? firstLine.trim().slice(0, 90) : '';
};

const Catalogue = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeSection, setActiveSection] = useState('all');
  const [addedId, setAddedId] = useState(null);
  const { addToCart } = useContext(CartContext);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const { data } = await axios.get('/api/products');
        if (data.success) {
          setProducts(data.data || []);
        }
      } catch (err) {
        console.error('Error loading catalogue:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, []);

  const groupedSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CATALOGUE_SECTIONS.map(section => {
      const items = products.filter(p => {
        if (!section.match(p)) return false;
        if (!q) return true;
        return (
          (p.name || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
        );
      });
      return { ...section, items };
    }).filter(s => (activeSection === 'all' || s.id === activeSection) && s.items.length > 0);
  }, [products, search, activeSection]);

  const totalShown = useMemo(
    () => groupedSections.reduce((sum, sec) => sum + sec.items.length, 0),
    [groupedSections]
  );

  const handleAdd = (product) => {
    const isBoat = product.name && product.name.toLowerCase().includes('boat');
    if (isBoat) {
      addToCart({
        ...product,
        _id: `${product._id}_small`,
        name: `${product.name} (Small Size)`,
        pricing: 475,
        selectedSize: 'Small'
      });
    } else {
      addToCart(product);
    }
    setAddedId(product._id);
    setTimeout(() => setAddedId(null), 1500);
  };

  return (
    <div className="min-h-screen py-8 sm:py-12 px-3 sm:px-6 md:px-8 font-sans">
      <div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto flex flex-col gap-8">

        {/* Hero Header */}
        <div className="glass rounded-3xl p-6 sm:p-10 border border-cream-dark/50 shadow-sm text-center flex flex-col items-center gap-3 relative overflow-hidden">
          <div className="inline-flex items-center gap-2 bg-gold/10 text-gold-dark px-3.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border border-gold/25">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Ascension Healing Products Catalogue</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-4xl font-bold text-charcoal-dark leading-tight">
            Sacred Ritual Essentials <span className="text-gold-dark italic">Catalogue</span>
          </h1>
          <p className="max-w-2xl text-xs sm:text-sm text-charcoal-light leading-relaxed">
            Explore our complete range of consecrated Camphor Bottles &amp; Cones, Handcrafted Wax Tablets, Intention &amp; Boat Candles, Crystal Bath Salts, Pocha Salt, Healing Oils, and Sacred White Sage Leaves.
          </p>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3 mt-2 print:hidden">
            <div className="relative w-64 sm:w-72">
              <input
                type="text"
                placeholder="Search in catalogue..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-cream-light border border-cream-dark/60 rounded-xl py-2 px-3.5 pl-9 text-xs text-charcoal focus:outline-none focus:border-sage"
              />
              <Search className="w-4 h-4 text-charcoal/50 absolute left-3 top-2.5" />
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="bg-charcoal-dark hover:bg-charcoal text-white text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-xl flex items-center gap-2 transition-colors shadow-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-gold" />
              <span>Print / Save PDF</span>
            </button>

            <Link
              to="/shop"
              className="bg-cream hover:bg-cream-dark text-charcoal-dark border border-cream-dark text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-sage" />
              <span>Full Store</span>
            </Link>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-2 justify-center print:hidden">
          <button
            onClick={() => setActiveSection('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'all'
                ? 'bg-sage text-white shadow-xs'
                : 'bg-cream-light text-charcoal-light hover:bg-cream-dark border border-cream-dark/50'
            }`}
          >
            All Ritual Categories ({products.filter(p => CATALOGUE_SECTIONS.some(s => s.match(p))).length})
          </button>
          {CATALOGUE_SECTIONS.map((sec) => (
            <button
              key={sec.id}
              onClick={() => setActiveSection(sec.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeSection === sec.id
                  ? 'bg-gold text-charcoal-dark font-bold shadow-xs'
                  : 'bg-cream-light text-charcoal-light hover:bg-cream-dark border border-cream-dark/50'
              }`}
            >
              {sec.title.replace('Ascension ', '').replace('Handcrafted ', '').replace('Sacred ', '')}
            </button>
          ))}
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="shimmer h-64 rounded-2xl"></div>
            ))}
          </div>
        ) : totalShown === 0 ? (
          <div className="glass rounded-2xl p-12 text-center border border-cream-dark/40">
            <p className="text-sm text-charcoal-light">No products matched "{search}".</p>
          </div>
        ) : (
          <div className="flex flex-col gap-10">
            {groupedSections.map((section) => (
              <section key={section.id} id={section.id} className="flex flex-col gap-4 break-inside-avoid-page">
                {/* Section Header */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-gold/30 pb-3 gap-1 text-left">
                  <div>
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-gold-dark shrink-0" />
                      <h2 className="font-serif text-xl sm:text-2xl font-bold text-charcoal-dark">
                        {section.title}
                      </h2>
                      <span className="text-[10px] font-bold bg-sage/10 text-sage px-2 py-0.5 rounded-full border border-sage/20">
                        {section.items.length} {section.items.length === 1 ? 'Item' : 'Items'}
                      </span>
                    </div>
                    <p className="text-xs text-charcoal-light mt-1">{section.subtitle}</p>
                  </div>
                </div>

                {/* Items Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-5">
                  {section.items.map((product) => {
                    const price = product.pricing || (product.name?.toLowerCase().includes('boat') ? 475 : 375);
                    const tagline = getShortTagline(product.description);
                    const badge = section.badgeFn(product);
                    return (
                      <div
                        key={product._id}
                        className="glass rounded-2xl overflow-hidden border border-cream-dark/50 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col p-2.5 sm:p-3.5 bg-white/85 group text-left"
                      >
                        <Link
                          to={`/product/${product._id}`}
                          className="relative h-36 sm:h-44 rounded-xl overflow-hidden bg-cream mb-2.5 block"
                        >
                          <img
                            src={product.images?.[0] ? getImageUrl(product.images[0], { thumb: true }) : ''}
                            alt={product.name}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <span className="absolute top-2 left-2 bg-white/95 backdrop-blur-xs text-charcoal-dark text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border border-cream-dark/50 shadow-2xs">
                            {badge}
                          </span>
                        </Link>

                        <Link to={`/product/${product._id}`} className="block">
                          <h3 className="font-serif text-xs sm:text-sm font-bold text-charcoal-dark leading-snug line-clamp-2 hover:text-gold-dark transition-colors">
                            {product.name}
                          </h3>
                        </Link>

                        {tagline && (
                          <p className="text-[10px] text-charcoal-light line-clamp-1 mt-1">
                            {tagline}
                          </p>
                        )}

                        <div className="mt-auto pt-2.5 border-t border-cream-dark/40 flex items-center justify-between gap-2">
                          <span className="font-serif text-sm sm:text-base font-bold text-gold-dark">
                            ₹{price}
                          </span>

                          <div className="flex items-center gap-1 print:hidden">
                            <Link
                              to={`/product/${product._id}`}
                              className="p-1.5 rounded-lg bg-cream/70 hover:bg-cream text-charcoal-dark transition-colors"
                              title="View Product"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleAdd(product)}
                              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer ${
                                addedId === product._id
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-sage hover:bg-sage-dark text-white'
                              }`}
                            >
                              {addedId === product._id ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <span>Add</span>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Catalogue;
