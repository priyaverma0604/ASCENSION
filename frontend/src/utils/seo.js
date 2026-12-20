export const SITE_BASE_URL = 'https://ascension.ind.in';
export const DEFAULT_OG_IMAGE =
  'https://res.cloudinary.com/w6xw4doy/image/upload/f_auto,q_auto/v1797788693/ascension_site_assets/og_favicon.webp';

const upsertMeta = (attrName, attrValue, content) => {
  if (typeof document === 'undefined' || !content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const upsertCanonical = (href) => {
  if (typeof document === 'undefined' || !href) return;
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
};

const setDynamicJsonLd = (schemaObj) => {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('dynamic-page-jsonld');
  if (!schemaObj) {
    if (existing) existing.remove();
    return;
  }
  const script = existing || document.createElement('script');
  script.id = 'dynamic-page-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(schemaObj);
  if (!existing) {
    document.head.appendChild(script);
  }
};

export const updateDocumentSeo = ({
  title,
  description,
  canonicalPath = '/',
  image = DEFAULT_OG_IMAGE,
  robots = 'index, follow',
  jsonLd = null,
}) => {
  if (typeof document === 'undefined') return;

  const cleanPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
  const fullUrl = cleanPath === '/' ? `${SITE_BASE_URL}/` : `${SITE_BASE_URL}${cleanPath}`;

  if (title) {
    document.title = title;
    upsertMeta('property', 'og:title', title);
    upsertMeta('name', 'twitter:title', title);
  }
  if (description) {
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:description', description);
    upsertMeta('name', 'twitter:description', description);
  }

  upsertCanonical(fullUrl);
  upsertMeta('property', 'og:url', fullUrl);
  upsertMeta('name', 'twitter:url', fullUrl);
  upsertMeta('property', 'og:image', image || DEFAULT_OG_IMAGE);
  upsertMeta('name', 'twitter:image', image || DEFAULT_OG_IMAGE);
  upsertMeta('name', 'robots', robots);
  setDynamicJsonLd(jsonLd);
};
