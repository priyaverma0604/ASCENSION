const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });

function getWebpRelPath(cloudinaryUrl) {
  const cleanU = cloudinaryUrl
    .replace(/\/image\/upload\/[^/]+\/(v\d+\/)/, '/image/upload/$1')
    .replace(/\/image\/upload\/f_auto[^/]*\//, '/image/upload/')
    .split('?')[0];

  // Extract relative path inside ascension_by_sonali/ if present
  let rel = '';
  const marker = '/ascension_by_sonali/';
  const idx = cleanU.indexOf(marker);
  if (idx !== -1) {
    rel = cleanU.substring(idx + marker.length);
  } else {
    rel = path.basename(cleanU);
  }

  // Turn "catalogue_2026/foo.png" -> "catalogue_2026__foo_png.webp"
  const flat = rel.replace(/\//g, '__').replace(/\./g, '_') + '.webp';
  return flat;
}

async function collect() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const cols = await db.listCollections().toArray();
  
  const urlRegex = /https?:\/\/res\.cloudinary\.com\/rsvuidqu\/[^"'\s\\\]]+/g;
  const mongoUrls = new Set();

  for (const c of cols) {
    if (c.name === 'visitlogs' || c.name === 'sessions') continue;
    const docs = await db.collection(c.name).find({}).toArray();
    for (const doc of docs) {
      const str = JSON.stringify(doc);
      const matches = str.match(urlRegex) || [];
      matches.forEach(m => mongoUrls.add(m));
    }
  }

  const mapPath = path.join(__dirname, 'cloudinary_url_map.json');
  const map = JSON.parse(fs.readFileSync(mapPath, 'utf8'));

  const assets = {}; // webpName -> { webpName, cloudinaryUrl, rawUrls: Set, mapKeys: Set }

  const stripTransform = (u) => {
    return u
      .replace(/\/image\/upload\/f_auto[^/]*\/(v\d+\/)/, '/image/upload/$1')
      .replace(/\/image\/upload\/f_auto[^/]*\//, '/image/upload/');
  };

  for (const [k, v] of Object.entries(map)) {
    const cleanV = stripTransform(v);
    const webpName = getWebpRelPath(cleanV);
    if (!assets[webpName]) {
      assets[webpName] = {
        webpName,
        cloudinaryUrl: cleanV,
        rawUrls: new Set(),
        mapKeys: new Set()
      };
    }
    assets[webpName].rawUrls.add(v);
    assets[webpName].mapKeys.add(k);
  }

  for (const u of mongoUrls) {
    const cleanU = stripTransform(u);
    const webpName = getWebpRelPath(cleanU);
    if (!assets[webpName]) {
      assets[webpName] = {
        webpName,
        cloudinaryUrl: cleanU,
        rawUrls: new Set(),
        mapKeys: new Set()
      };
    }
    assets[webpName].rawUrls.add(u);
  }

  const outList = Object.values(assets).map(a => ({
    webpName: a.webpName,
    cloudinaryUrl: a.cloudinaryUrl,
    rawUrls: Array.from(a.rawUrls),
    mapKeys: Array.from(a.mapKeys)
  }));

  fs.writeFileSync(path.join(__dirname, 'migration_assets_manifest.json'), JSON.stringify(outList, null, 2));
  console.log('Total unique collision-free WebP assets:', outList.length);
  console.log('Total MongoDB Cloudinary URLs matched:', mongoUrls.size);
  await mongoose.disconnect();
}

collect().catch(console.error);
