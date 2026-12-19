const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });
const Product = require('../models/Product');

const RESULTS_JSON = 'C:/Users/Dell/.gemini/antigravity/brain/6522ba4a-1026-423b-a7ff-ffb887706b99/scratch/batch2_second_images.json';

async function run() {
  const items = JSON.parse(fs.readFileSync(RESULTS_JSON, 'utf8'));
  await mongoose.connect(process.env.MONGODB_URI);

  let updated = 0;
  for (const item of items) {
    const prod = await Product.findById(item.id);
    if (!prod) {
      console.error(`[MISSING] ${item.id} (${item.name})`);
      continue;
    }
    const primary = (prod.images && prod.images[0]) ? prod.images[0] : item.second_image;
    prod.images = [primary, item.second_image];
    await prod.save();
    updated++;
    console.log(`[UPDATED ${updated}/${items.length}] ${prod.name} -> images[0]=${primary.split('/').pop()}, images[1]=${item.second_image.split('/').pop()}`);
  }

  console.log(`\nDone updating ${updated}/${items.length} products in MongoDB.`);
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
