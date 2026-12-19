import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * ScrollToTop component:
 * Scrolls to top on forward navigation (PUSH/REPLACE) or to a #hash anchor,
 * while preserving scroll position on browser Back/Forward (POP) navigation.
 */
const ScrollToTop = () => {
  const { pathname, search, hash } = useLocation();
  const navigationType = useNavigationType();
  const prevPathRef = useRef(pathname);

  useEffect(() => {
    const pathChanged = prevPathRef.current !== pathname;
    prevPathRef.current = pathname;

    if (hash) {
      const elementId = hash.replace('#', '');
      const timeoutId = setTimeout(() => {
        const element = document.getElementById(elementId) || document.querySelector(hash);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
        } else if (navigationType !== 'POP') {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        }
      }, 50);

      return () => clearTimeout(timeoutId);
    }

    // Preserve user scroll position on browser Back/Forward (POP)
    if (navigationType === 'POP') {
      return;
    }

    // Avoid jarring scroll jump when filtering query params in place on /shop
    if (!pathChanged && pathname === '/shop') {
      return;
    }

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, search, hash, navigationType]);

  return null;
};

export default ScrollToTop;
