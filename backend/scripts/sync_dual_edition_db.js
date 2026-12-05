const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });
const Product = require('../models/Product');

const RESULTS_PATH = path.join(__dirname, 'dual_edition_results.json');
const MAP_PATHS = [
  path.join(__dirname, 'cloudinary_url_map.json'),
  path.join(__dirname, '../../frontend/src/data/cloudinaryMap.json'),
  path.join(__dirname, '../../admin/src/data/cloudinaryMap.json')
];

const OLD_HANGING_LINE =
  'Handcrafted Flower Wax Tablet with Hanging Eyelet — ideal for hanging in closets, bathrooms, workplaces, bedrooms, cars, wardrobes, and sacred prayer spaces.';

async function run() {
  const { restored, added } = JSON.parse(fs.readFileSync(RESULTS_PATH, 'utf8'));

  // 1. Update URL maps
  const baseMap = JSON.parse(fs.readFileSync(MAP_PATHS[0], 'utf8'));
  for (const r of restored) {
    for (const k of r.legacy_keys) {
      baseMap[k] = r.secure_url;
    }
  }
  for (const a of added) {
    baseMap[a.map_key] = a.secure_url;
  }
  for (const p of MAP_PATHS) {
    fs.writeFileSync(p, JSON.stringify(baseMap, null, 2), 'utf8');
    console.log(`Updated map: ${p}`);
  }

  // 2. Connect to MongoDB Atlas
  await mongoose.connect(process.env.MONGODB_URI);

  // Restore original 5 Boat Candles + 5 Wax Tablets
  for (const r of restored) {
    const doc = await Product.findOne({ name: r.product_name });
    if (!doc) {
      console.warn(`[WARN] Original product missing: ${r.product_name}`);
      continue;
    }
    let cleanDesc = doc.description || '';
    if (cleanDesc.includes(OLD_HANGING_LINE)) {
      cleanDesc = cleanDesc.replace(`\n\n${OLD_HANGING_LINE}`, '').replace(OLD_HANGING_LINE, '').trim();
    }
    await Product.updateOne(
      { _id: doc._id },
      { $set: { images: [r.secure_url], description: cleanDesc } }
    );
    console.log(`[RESTORED DB] ${r.product_name} (₹${doc.pricing}) -> ${r.secure_url}`);
  }

  // Add/upsert 5 new Boat Candles + 5 new Flower Wax Tablets
  for (const a of added) {
    const baseDoc = await Product.findOne({ name: a.base_name });
    let desc = baseDoc ? (baseDoc.description || '') : '';
    if (desc) {
      desc = desc.replace(new RegExp(a.base_name, 'gi'), a.new_name);
      const lines = desc.split('\n');
      if (lines[0].startsWith('Tagline:')) {
        lines.splice(1, 0, '', a.extra_note);
        desc = lines.join('\n');
      } else {
        desc = `${a.extra_note}\n\n${desc}`;
      }
    } else {
      desc = a.extra_note;
    }

    const upserted = await Product.findOneAndUpdate(
      { name: a.new_name },
      {
        $set: {
          name: a.new_name,
          category: a.category,
          pricing: a.pricing,
          stock: 50,
          images: [a.secure_url],
          description: desc
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    console.log(`[UPSERTED NEW] ${upserted.name} (₹${upserted.pricing}, ${upserted.category}) -> ${a.secure_url}`);
  }

  // Export updated catalogue JSON for PDF generation
  const cats = ['Healing Camphor', 'Wax Tablets', 'Candles', 'Diwali Special', 'Bath Salts', 'Healing Oils', 'Sage Leaves'];
  const allCatalogueProducts = await mongoose.connection.db.collection('products').find({
    category: { $in: cats }
  }).toArray();
  const expPath = 'C:/Users/Dell/.gemini/antigravity/brain/6522ba4a-1026-423b-a7ff-ffb887706b99/scratch/catalogue_export.json';
  fs.writeFileSync(expPath, JSON.stringify(allCatalogueProducts, null, 2), 'utf8');
  console.log(`\nExported ${allCatalogueProducts.length} catalogue products to ${expPath}`);

  await mongoose.disconnect();
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
