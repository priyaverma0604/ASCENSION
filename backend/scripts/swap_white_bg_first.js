const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });
const Product = require('../models/Product');

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);

  const products = await Product.find({
    category: { $in: ['Bath Salts', 'Candles', 'Healing Camphor', 'Wax Tablets'] }
  }).sort('category name');

  let swapped = 0;
  let alreadyFirst = 0;

  for (const prod of products) {
    if (!Array.isArray(prod.images) || prod.images.length !== 2) continue;

    const [img0, img1] = prod.images;
    const isImg1NoBg = /_2\.webp(\?|$)/i.test(img1);
    const isImg0NoBg = /_2\.webp(\?|$)/i.test(img0);

    if (isImg1NoBg && !isImg0NoBg) {
      prod.images = [img1, img0];
      await prod.save();
      swapped++;
      console.log(`[SWAPPED ${swapped}] ${prod.name} -> 1st=${img1.split('/').pop()}, 2nd=${img0.split('/').pop()}`);
    } else if (isImg0NoBg) {
      alreadyFirst++;
      console.log(`[OK] ${prod.name} already has white-bg first.`);
    }
  }

  console.log(`\nCompleted: swapped ${swapped} products (already first: ${alreadyFirst}).`);
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
