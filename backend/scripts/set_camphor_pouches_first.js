const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });
const Product = require('../models/Product');

const RESULTS_JSON = 'C:/Users/Dell/.gemini/antigravity/brain/6522ba4a-1026-423b-a7ff-ffb887706b99/scratch/camphor_pouch_results.json';

async function run() {
  const items = JSON.parse(fs.readFileSync(RESULTS_JSON, 'utf8'));
  await mongoose.connect(process.env.MONGODB_URI);

  for (const item of items) {
    const prod = await Product.findById(item.id);
    if (!prod) {
      console.error(`[MISSING] ${item.id} (${item.name})`);
      continue;
    }
    const existingLifestyle = (prod.images || []).find((u) => !/_2\.webp/.test(u)) || prod.images[0];
    prod.images = [item.white_url, existingLifestyle];
    await prod.save();
    console.log(`[UPDATED] ${prod.name} -> 1st=${item.white_url.split('/').pop()}, 2nd=${existingLifestyle.split('/').pop()}`);
  }

  console.log('\nCompleted MongoDB update for all 5 Camphor Pouches.');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
