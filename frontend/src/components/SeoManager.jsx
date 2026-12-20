import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { updateDocumentSeo } from '../utils/seo';

const ROUTE_SEO_CONFIG = {
  '/': {
    title: 'Ascension by Sonali Bhasin Kumar | Spiritual Healing, Theta & Sound Bath New Delhi',
    description:
      'Ascension by Sonali Bhasin Kumar in Hauz Khas Enclave, New Delhi offers Theta Healing, Sound Bath Healing, Ancestral Karma Clearing, Aura Diagnosis, and energized Bhimseni Camphor, Candles, Wax Tablets & Healing Oils.',
  },
  '/services': {
    title: 'Theta Healing, Sound Bath & Aura Diagnosis in New Delhi | Ascension by Sonali',
    description:
      'Book 1-on-1 Theta Healing, Tibetan Sound Bath therapy, Chakra Balancing, and Intuitive Aura Diagnosis with Sonali Bhasin Kumar in Hauz Khas Enclave, New Delhi or online pan-India.',
  },
  '/programs': {
    title: 'Guided Spiritual & Ancestral Healing Programs | Ascension by Sonali',
    description:
      'Explore 9-Day Navratri Sadhana, Ancestral Karma Clearing, Gratitude Awakening, and transformational meditation programs guided by Sonali Bhasin Kumar.',
  },
  '/ancestral-healing-program': {
    title: 'Ancestral Healing & Pitrudosh Nivaran Program | Ascension by Sonali',
    description:
      'Release generational blockages, heal ancestral trauma, and restore family harmony with the guided Ancestral Healing Program by Sonali Bhasin Kumar.',
    canonicalPath: '/ancestral-healing-program',
  },
  '/shop': {
    title: 'Shop Bhimseni Camphor, Intention Candles, Bath Salts, Oils & Crystals | Ascension',
    description:
      'Order pure consecrated Bhimseni Camphor bottles, cones & pouches, Botanical Wax Tablets, Wooden Boat Candles, Herbal Bath Salts, Pocha Salt, Healing Oils, and energized Crystals pan-India.',
  },
  '/about': {
    title: 'About Sonali Bhasin Kumar | Spiritual Healer & Founder of Ascension, New Delhi',
    description:
      'Learn about Sonali Bhasin Kumar, founder of Ascension in Hauz Khas Enclave, New Delhi — Certified Theta Healer, Sound Therapist, mentor, and philanthropist.',
  },
  '/community': {
    title: 'Sacred Spiritual Community & Reflections | Ascension by Sonali',
    description:
      'Connect with seekers in the Ascension spiritual community, read daily reflections, meditation insights, and upcoming healing events.',
  },
  '/webinars': {
    title: 'Live Spiritual Webinars & Meditations | Ascension by Sonali',
    description:
      'Register for upcoming live interactive healing webinars, ancestral clearing masterclasses, and guided meditation sessions by Sonali Bhasin Kumar.',
    canonicalPath: '/webinars',
  },
  '/ancestral-healing-webinar': {
    title: 'Ancestral Healing Live Webinar with Sonali Bhasin Kumar | Ascension',
    description:
      'Join Sonali Bhasin Kumar live to uncover inherited emotional and energetic patterns and begin ancestral healing.',
    canonicalPath: '/ancestral-healing-webinar',
  },
  '/ngo': {
    title: 'Ascension Seva NGO | Shiksha Kendra, Animal Welfare & Food Drives Delhi',
    description:
      'Discover Ascension Seva Foundation initiatives in New Delhi supporting underprivileged children education, daily Mahabhoj food seva, women hygiene, and stray animal care.',
  },
  '/csr': {
    title: 'CSR Partnerships & Holistic Employee Wellness | Ascension by Sonali',
    description:
      'Partner with Ascension for Corporate Social Responsibility education drives, community welfare, and corporate mindfulness & sound healing workshops.',
  },
  '/donate': {
    title: 'Support Ascension Seva | Donate for Food Seva, Education & Gau Seva',
    description:
      'Contribute directly to daily Mahabhoj meals, Shiksha Kendra children education, sanitary dignity drives, and animal welfare.',
  },
  '/contact': {
    title: 'Contact & Visit K-30A Hauz Khas Enclave, New Delhi | Ascension by Sonali',
    description:
      'Book healing sessions, upload a photo for aura diagnosis, or call +91 84471 21061 to connect with Ascension by Sonali Bhasin Kumar at K-30A, Hauz Khas Enclave, New Delhi.',
  },
};

const ALIAS_CANONICALS = {
  '/webinar': '/webinars',
  '/ancestral-program': '/ancestral-healing-program',
  '/ancestral-webinar': '/ancestral-healing-webinar',
  '/webinar/ancestral-healing': '/ancestral-healing-webinar',
  '/webinars/ancestral-healing': '/ancestral-healing-webinar',
};

const NOINDEX_PREFIXES = ['/admin', '/profile', '/login', '/register', '/forgot-password', '/reset-password', '/thank-you'];

const SeoManager = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    // Dynamic /product/:id and /program/:id handle their own SEO once data loads
    if (pathname.startsWith('/product/')) return;
    if (pathname.includes('/dashboard')) {
      updateDocumentSeo({
        title: 'Program Dashboard | Ascension by Sonali',
        description: 'Participant learning dashboard for Ascension spiritual programs.',
        canonicalPath: pathname,
        robots: 'noindex, nofollow',
      });
      return;
    }

    if (NOINDEX_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
      updateDocumentSeo({
        title: 'Ascension by Sonali',
        description: 'Ascension by Sonali account and booking portal.',
        canonicalPath: pathname,
        robots: 'noindex, nofollow',
      });
      return;
    }

    const canonical = ALIAS_CANONICALS[pathname] || pathname;
    const match = ROUTE_SEO_CONFIG[canonical] || ROUTE_SEO_CONFIG[pathname];
    if (match) {
      updateDocumentSeo({
        title: match.title,
        description: match.description,
        canonicalPath: match.canonicalPath || canonical,
        robots: 'index, follow',
      });
    } else if (!pathname.startsWith('/program')) {
      updateDocumentSeo({
        title: ROUTE_SEO_CONFIG['/'].title,
        description: ROUTE_SEO_CONFIG['/'].description,
        canonicalPath: '/',
        robots: 'index, follow',
      });
    }
  }, [pathname]);

  return null;
};

export default SeoManager;
