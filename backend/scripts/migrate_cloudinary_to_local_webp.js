const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });

const MANIFEST_PATH = path.join(__dirname, 'migration_assets_manifest.json');
const MAP_PATHS = [
  path.join(__dirname, 'cloudinary_url_map.json'),
  path.join(__dirname, '../../frontend/src/data/cloudinaryMap.json'),
  path.join(__dirname, '../../admin/src/data/cloudinaryMap.json')
];

function getWebpRelPath(cloudinaryUrl) {
  const cleanU = cloudinaryUrl
    .replace(/\/image\/upload\/[^/]+\/(v\d+\/)/, '/image/upload/$1')
    .replace(/\/image\/upload\/f_auto[^/]*\//, '/image/upload/')
    .split('?')[0];

  let rel = '';
  const marker = '/ascension_by_sonali/';
  const idx = cleanU.indexOf(marker);
  if (idx !== -1) {
    rel = cleanU.substring(idx + marker.length);
  } else {
    rel = path.basename(cleanU);
  }
  return rel.replace(/\//g, '__').replace(/\./g, '_') + '.webp';
}

async function run() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const frontendWebpDir = path.join(__dirname, '../../frontend/public/uploads/webp');

  // Build lookups
  const urlToWebp = {};
  const newMap = {};

  for (const entry of manifest) {
    const webpFile = path.join(frontendWebpDir, entry.webpName);
    if (!fs.existsSync(webpFile)) {
      throw new Error(`Missing WebP file: ${webpFile}`);
    }
    const targetWebPath = `/uploads/webp/${entry.webpName}`;
    urlToWebp[entry.cloudinaryUrl] = targetWebPath;
    for (const r of entry.rawUrls || []) {
      urlToWebp[r] = targetWebPath;
    }
    for (const k of entry.mapKeys || []) {
      newMap[k] = targetWebPath;
    }
  }

  // Write updated URL maps to backend, frontend, and admin
  for (const p of MAP_PATHS) {
    fs.writeFileSync(p, JSON.stringify(newMap, null, 2), 'utf8');
    console.log(`Updated URL map (${Object.keys(newMap).length} keys): ${p}`);
  }

  const resolveField = (val) => {
    if (!val || typeof val !== 'string') return val;
    if (urlToWebp[val]) return urlToWebp[val];
    if (val.includes('res.cloudinary.com/rsvuidqu/')) {
      const candidate = `/uploads/webp/${getWebpRelPath(val)}`;
      if (fs.existsSync(path.join(__dirname, '../../frontend/public', candidate))) {
        return candidate;
      }
    }
    return val;
  };

  console.log('\nConnecting to MongoDB Atlas...');
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;

  const collectionsConfig = [
    { name: 'products', strFields: ['image'], arrFields: ['images'] },
    { name: 'programs', strFields: ['image', 'coverImage'], arrFields: ['images'] },
    { name: 'workshops', strFields: ['image'], arrFields: ['images'] },
    { name: 'webinars', strFields: ['coverImage', 'upiQrCodeImage'], arrFields: [] },
    { name: 'services', strFields: ['image'], arrFields: [] },
    { name: 'testimonials', strFields: ['image'], arrFields: [] },
    { name: 'communityposts', strFields: ['image'], arrFields: [] },
    { name: 'assignments', strFields: ['image'], arrFields: [] },
    { name: 'retreats', strFields: ['image'], arrFields: ['images'] }
  ];

  for (const cfg of collectionsConfig) {
    const col = db.collection(cfg.name);
    const docs = await col.find({}).toArray();
    let updatedCount = 0;

    for (const doc of docs) {
      const updateSet = {};
      for (const f of cfg.strFields) {
        if (doc[f]) {
          const nextVal = resolveField(doc[f]);
          if (nextVal !== doc[f]) updateSet[f] = nextVal;
        }
      }
      for (const af of cfg.arrFields) {
        if (Array.isArray(doc[af])) {
          const nextArr = doc[af].map(item => resolveField(item));
          if (JSON.stringify(nextArr) !== JSON.stringify(doc[af])) {
            updateSet[af] = nextArr;
          }
        }
      }

      if (Object.keys(updateSet).length > 0) {
        await col.updateOne({ _id: doc._id }, { $set: updateSet });
        updatedCount++;
      }
    }
    console.log(`${cfg.name}: updated ${updatedCount}/${docs.length} documents.`);
  }

  await mongoose.disconnect();
  console.log('\nAll maps & MongoDB collections migrated cleanly to local WebP!');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
