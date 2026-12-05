const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });
const Product = require('../models/Product');

const RESULTS_PATH = path.join(__dirname, 'boat_candles_upload_results.json');
const MAP_PATHS = [
  path.join(__dirname, 'cloudinary_url_map.json'),
  path.join(__dirname, '../../frontend/src/data/cloudinaryMap.json'),
  path.join(__dirname, '../../admin/src/data/cloudinaryMap.json')
];

async function run() {
  const results = JSON.parse(fs.readFileSync(RESULTS_PATH, 'utf8'));

  // 1. Update all 3 URL maps
  const baseMap = JSON.parse(fs.readFileSync(MAP_PATHS[0], 'utf8'));
  for (const item of results) {
    for (const k of item.legacy_keys) {
      baseMap[k] = item.secure_url;
    }
  }
  for (const p of MAP_PATHS) {
    fs.writeFileSync(p, JSON.stringify(baseMap, null, 2), 'utf8');
    console.log(`Updated map: ${p}`);
  }

  // 2. Update MongoDB Atlas
  await mongoose.connect(process.env.MONGODB_URI);
  for (const item of results) {
    const updated = await Product.findOneAndUpdate(
      { name: item.product_name },
      {
        $set: {
          images: [item.secure_url],
          pricing: 475
        }
      },
      { new: true }
    );
    if (updated) {
      console.log(`[DB UPDATED] ${updated.name} | ₹${updated.pricing} | ${updated.images[0]}`);
    } else {
      console.warn(`[DB WARNING] Not found: ${item.product_name}`);
    }
  }

  await mongoose.disconnect();
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
