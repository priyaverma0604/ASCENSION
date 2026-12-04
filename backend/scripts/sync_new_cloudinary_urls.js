const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });

const NEW_MAP_FILE = path.join(__dirname, 'new_cloudinary_webp_map.json');
const MAP_PATHS = [
  path.join(__dirname, 'cloudinary_url_map.json'),
  path.join(__dirname, '../../frontend/src/data/cloudinaryMap.json'),
  path.join(__dirname, '../../admin/src/data/cloudinaryMap.json')
];

async function run() {
  const webpToCld = JSON.parse(fs.readFileSync(NEW_MAP_FILE, 'utf8'));
  console.log(`Loaded ${Object.keys(webpToCld).length} uploaded WebP -> w6xw4doy Cloudinary mappings.`);

  const oldMap = JSON.parse(fs.readFileSync(MAP_PATHS[0], 'utf8'));
  const updatedMap = {};

  for (const [k, v] of Object.entries(oldMap)) {
    if (webpToCld[v]) {
      updatedMap[k] = webpToCld[v];
    } else if (v.includes('/uploads/webp/')) {
      const cleanKey = v.replace('/uploads/webp/thumb/', '/uploads/webp/');
      updatedMap[k] = webpToCld[cleanKey] || v;
    } else {
      updatedMap[k] = v;
    }
  }

  // Also add direct /uploads/webp/... and basename keys so legacy paths resolve cleanly
  for (const [webpPath, cldUrl] of Object.entries(webpToCld)) {
    updatedMap[webpPath] = cldUrl;
    const base = path.basename(webpPath);
    updatedMap[base] = cldUrl;
    updatedMap[webpPath.replace('/uploads/webp/', '/uploads/webp/thumb/')] = cldUrl;
  }

  for (const p of MAP_PATHS) {
    fs.writeFileSync(p, JSON.stringify(updatedMap, null, 2), 'utf8');
    console.log(`Updated URL map (${Object.keys(updatedMap).length} keys): ${p}`);
  }

  const resolveField = (val) => {
    if (!val || typeof val !== 'string') return val;
    if (webpToCld[val]) return webpToCld[val];
    if (val.includes('/uploads/webp/thumb/')) {
      const normalized = val.replace('/uploads/webp/thumb/', '/uploads/webp/');
      if (webpToCld[normalized]) return webpToCld[normalized];
    }
    if (updatedMap[val]) return updatedMap[val];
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

  // Final audit across collections
  let oldRsvCount = 0;
  let localWebpLeft = 0;
  let newW6Count = 0;
  const cols = await db.listCollections().toArray();
  for (const c of cols) {
    if (c.name === 'visitlogs' || c.name === 'sessions') continue;
    const docs = await db.collection(c.name).find({}).toArray();
    for (const doc of docs) {
      const s = JSON.stringify(doc);
      if (s.includes('res.cloudinary.com/rsvuidqu')) oldRsvCount++;
      if (s.includes('/uploads/webp/')) localWebpLeft++;
      if (s.includes('res.cloudinary.com/w6xw4doy')) newW6Count++;
    }
  }
  console.log(`\nMongoDB Audit -> new w6xw4doy docs: ${newW6Count} | old rsvuidqu docs: ${oldRsvCount} | local /uploads/webp docs: ${localWebpLeft}`);

  await mongoose.disconnect();
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
