import React, { useEffect, useRef, useContext } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';

// Helper to get or generate anonymous visitor ID
const getVisitorId = () => {
  try {
    let vid = localStorage.getItem('ascension_visitor_id');
    if (!vid) {
      vid = 'v_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
      localStorage.setItem('ascension_visitor_id', vid);
    }
    return vid;
  } catch (e) {
    return 'v_anonymous_' + Date.now().toString(36);
  }
};

// Helper to parse and persist UTM and Meta campaign parameters
const getCampaignParams = () => {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    let utmSource = searchParams.get('utm_source') || searchParams.get('source') || '';
    const utmMedium = searchParams.get('utm_medium') || '';
    const utmCampaign = searchParams.get('utm_campaign') || searchParams.get('campaign') || '';
    const utmContent = searchParams.get('utm_content') || '';
    const utmTerm = searchParams.get('utm_term') || '';
    const fbclid = searchParams.get('fbclid') || '';

    // Auto-detect Instagram / Facebook In-App Browser if no explicit UTM source is provided
    const isMetaApp = typeof navigator !== 'undefined' && /Instagram|FBAN|FBAV|FB_IAB|Threads/i.test(navigator.userAgent || '');
    if (!utmSource && isMetaApp) {
      utmSource = 'Instagram (In-App)';
    }

    // If new UTM parameters exist in current URL, save to sessionStorage and localStorage
    if (utmSource || utmCampaign || fbclid) {
      const campaignData = {
        utmSource,
        utmMedium,
        utmCampaign,
        utmContent,
        utmTerm,
        fbclid,
        storedAt: Date.now()
      };
      try {
        sessionStorage.setItem('ascension_campaign_params', JSON.stringify(campaignData));
        localStorage.setItem('ascension_campaign_params', JSON.stringify(campaignData));
      } catch (e) {}
      return campaignData;
    }

    // Otherwise, check if user arrived earlier via a campaign
    try {
      const stored = sessionStorage.getItem('ascension_campaign_params') || localStorage.getItem('ascension_campaign_params');
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {}

    if (isMetaApp) {
      return { utmSource: 'Instagram (In-App)' };
    }

    return {};
  } catch (e) {
    return {};
  }
};

const VisitorTracker = () => {
  const location = useLocation();
  const { user } = useContext(AuthContext) || {};
  const lastTrackedPath = useRef('');

  const sendTrackingPing = async (path, title, isHeartbeat = false) => {
    try {
      const visitorId = getVisitorId();
      if (isHeartbeat) {
        await axios.post('/api/analytics/track', {
          visitorId,
          pagePath: path || window.location.pathname,
          userId: user?._id || null,
          isHeartbeat: true
        });
        return;
      }
      const campaign = getCampaignParams();

      await axios.post('/api/analytics/track', {
        visitorId,
        pagePath: path || window.location.pathname,
        pageTitle: title || document.title || 'Ascension Page',
        referrer: document.referrer || '',
        userId: user?._id || null,
        userName: user?.name || null,
        userEmail: user?.email || null,
        utmSource: campaign.utmSource || '',
        utmMedium: campaign.utmMedium || '',
        utmCampaign: campaign.utmCampaign || '',
        utmContent: campaign.utmContent || '',
        utmTerm: campaign.utmTerm || '',
        fbclid: campaign.fbclid || '',
        isHeartbeat: false
      });
    } catch (err) {
      // Silently fail without interrupting user experience
    }
  };

  // Track page navigation
  useEffect(() => {
    const currentPath = location.pathname + location.search;
    if (lastTrackedPath.current !== currentPath) {
      lastTrackedPath.current = currentPath;

      // Track Meta Pixel SPA PageView if script is loaded
      if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
        try {
          window.fbq('track', 'PageView');
        } catch (e) {}
      }

      // Small timeout to allow document.title to update
      const timer = setTimeout(() => {
        sendTrackingPing(currentPath, document.title, false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [location.pathname, location.search, user?._id]);

  // Keep presence alive every 5 minutes while user actively browses tab
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        sendTrackingPing(location.pathname + location.search, document.title, true);
      }
    }, 300000); // 5 minutes heartbeat

    return () => clearInterval(interval);
  }, [location.pathname, user?._id]);

  return null;
};

export default VisitorTracker;

