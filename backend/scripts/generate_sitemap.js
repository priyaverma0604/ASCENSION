const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });
const Product = require('../models/Product');
const Program = require('../models/Program');

const SITE_URL = 'https://ascension.ind.in';
const OUT_PATH = path.join(__dirname, '../../frontend/public/sitemap.xml');

const fmtDate = (d) => {
  try {
    return new Date(d || Date.now()).toISOString().split('T')[0];
  } catch {
    return new Date().toISOString().split('T')[0];
  }
};

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);

  const today = fmtDate(new Date());
  const staticUrls = [
    { loc: `${SITE_URL}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
    { loc: `${SITE_URL}/programs`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
    { loc: `${SITE_URL}/ancestral-healing-program`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
    { loc: `${SITE_URL}/services`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
    { loc: `${SITE_URL}/shop`, lastmod: today, changefreq: 'daily', priority: '0.9' },
    { loc: `${SITE_URL}/about`, lastmod: today, changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/community`, lastmod: today, changefreq: 'daily', priority: '0.7' },
    { loc: `${SITE_URL}/webinars`, lastmod: today, changefreq: 'weekly', priority: '0.7' },
    { loc: `${SITE_URL}/ancestral-healing-webinar`, lastmod: today, changefreq: 'weekly', priority: '0.7' },
    { loc: `${SITE_URL}/ngo`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/csr`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/donate`, lastmod: today, changefreq: 'monthly', priority: '0.7' },
    { loc: `${SITE_URL}/contact`, lastmod: today, changefreq: 'monthly', priority: '0.8' },
  ];

  const [programs, products] = await Promise.all([
    Program.find({}).select('_id updatedAt createdAt').sort({ createdAt: -1 }).lean(),
    Product.find({}).select('_id updatedAt createdAt').sort({ createdAt: -1 }).lean(),
  ]);

  const entries = [...staticUrls];

  for (const prog of programs) {
    entries.push({
      loc: `${SITE_URL}/programs/${prog._id}`,
      lastmod: fmtDate(prog.updatedAt || prog.createdAt),
      changefreq: 'weekly',
      priority: '0.85',
    });
  }

  for (const prod of products) {
    entries.push({
      loc: `${SITE_URL}/product/${prod._id}`,
      lastmod: fmtDate(prod.updatedAt || prod.createdAt),
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  const xmlLines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (u) =>
        `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    ),
    '</urlset>',
    '',
  ];

  fs.writeFileSync(OUT_PATH, xmlLines.join('\n'), 'utf8');
  console.log(`Generated ${OUT_PATH}: ${staticUrls.length} static + ${programs.length} programs + ${products.length} products = ${entries.length} total URLs.`);
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
