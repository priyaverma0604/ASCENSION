const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });
const Product = require('../models/Product');

const RESULTS_JSON = 'C:/Users/Dell/.gemini/antigravity/brain/6522ba4a-1026-423b-a7ff-ffb887706b99/scratch/batch3_pillar_salt.json';

const PILLAR_DESCRIPTIONS = {
  'Ascension Health Pillar Candle': `Tagline: Restore • Rejuvenate • Renew

Hand-poured double-wick fluted botanical pillar candle crafted with healing herbs, natural soy-beeswax blend, and pure restorative essential oils. Designed to anchor daily wellness, meditation, breathwork, and inner renewal.

Why Use:
- Create a calming, restorative sanctuary at home or workspace
- Support intention-setting for health, vitality, and inner balance
- Clean-burning double-wick fluted pillar design with natural botanicals
- Complements meditation, yoga, prayer, and evening wind-down rituals

Ingredients:
Natural Wax, Essential Oils (Lavender, Sandalwood, Rosemary), Sacred Botanical Herbs, Double Cotton Wick.

How to Use:
1. Place on a heat-resistant dish or tray away from drafts.
2. Take slow deep breaths, set an intention for vitality and wellbeing, and light both wicks mindfully.
3. Sit for 10–15 minutes of meditation, breathwork, or quiet reflection.
4. Extinguish safely after your ritual.

Important Information:
For ritual and ambience use only. Never leave a burning candle unattended. Keep away from children, pets, and flammable materials.`,

  'Ascension Love & Peace Pillar Candle': `Tagline: Love • Peace • Harmony

Hand-poured double-wick fluted floral pillar candle infused with dried rose petals, soothing floral botanicals, and calming essential oils. Thoughtfully crafted to soften emotional stress and welcome self-love, peace, and heart-centered harmony.

Why Use:
- Cultivate self-love, compassion, and emotional calm
- Create a peaceful, loving atmosphere for relationships and home
- Clean-burning double-wick fluted pillar design with natural rose petals
- Ideal for meditation, prayer, journaling, and bedtime relaxation

Ingredients:
Natural Wax, Pure Rose Essential Oil, Dried Rose Petals & Botanicals, Double Cotton Wick.

How to Use:
1. Place on a stable, heat-resistant tray away from drafts.
2. Set an intention for peace, forgiveness, and heartfelt harmony before lighting both wicks.
3. Spend 10–15 minutes in quiet reflection or gratitude.
4. Extinguish completely after use.

Important Information:
For ritual and ambience use only. Never leave a burning candle unattended. Keep away from children, pets, and flammable materials.`,

  'Ascension Abundance Pillar Candle': `Tagline: Attract • Align • Manifest

Hand-poured double-wick fluted abundance pillar candle crafted with cinnamon bark, prosperity spices, natural crystals, and uplifting essential oils. Designed to focus intentions toward prosperity, career growth, financial clarity, and aligned action.

Why Use:
- Support manifestation, gratitude, and prosperity intention rituals
- Focus clarity around career, business, and financial goals
- Clean-burning double-wick fluted pillar design with cinnamon & sacred spices
- Enhances meditation, journaling, and morning workspace rituals

Ingredients:
Natural Wax, Essential Oils (Frankincense, Orange, Patchouli), Cinnamon Bark & Prosperity Spices, Charged Crystal Chips, Double Cotton Wick.

How to Use:
1. Place on a heat-resistant surface away from drafts.
2. Affirm your prosperity goals clearly before lighting both wicks mindfully.
3. Reflect or journal for 10–15 minutes on gratitude and aligned action.
4. Extinguish safely when finished.

Important Information:
For ritual and ambience use only. Never leave a burning candle unattended. Keep away from children, pets, and flammable materials.`
};

async function run() {
  const items = JSON.parse(fs.readFileSync(RESULTS_JSON, 'utf8'));
  await mongoose.connect(process.env.MONGODB_URI);

  // 1. Remove the mistakenly attached 2nd image from Ascension Health Candle (6a9c71d4e6cc494d4ee4aa39)
  const healthCandle = await Product.findById('6a9c71d4e6cc494d4ee4aa39');
  if (healthCandle) {
    healthCandle.images = healthCandle.images && healthCandle.images.length > 0 ? [healthCandle.images[0]] : [];
    await healthCandle.save();
    console.log(`[CLEANED] Ascension Health Candle -> images=${JSON.stringify(healthCandle.images)}`);
  }

  // 2. Process the 3 new Pillar Candles + Cleansing Bath Salt 2nd image
  for (const item of items) {
    if (item.kind === 'second_image') {
      const salt = await Product.findById(item.id);
      if (!salt) {
        console.error(`[MISSING] ${item.id} (${item.name})`);
        continue;
      }
      const primary = salt.images && salt.images[0] ? salt.images[0] : item.url;
      salt.images = [primary, item.url];
      await salt.save();
      console.log(`[UPDATED 2ND IMG] ${salt.name} -> images[0]=${primary.split('/').pop()}, images[1]=${item.url.split('/').pop()}`);
    } else if (item.kind === 'new_pillar') {
      let existing = await Product.findOne({ name: item.name });
      if (existing) {
        existing.images = [item.url];
        existing.category = 'Candles';
        existing.pricing = 575;
        existing.stock = existing.stock || 50;
        existing.description = PILLAR_DESCRIPTIONS[item.name] || existing.description;
        await existing.save();
        console.log(`[UPDATED PILLAR] ${existing.name} (${existing._id}) -> ₹${existing.pricing}`);
      } else {
        const created = await Product.create({
          name: item.name,
          category: 'Candles',
          pricing: 575,
          stock: 50,
          images: [item.url],
          description: PILLAR_DESCRIPTIONS[item.name],
        });
        console.log(`[CREATED PILLAR] ${created.name} (${created._id}) -> ₹${created.pricing}`);
      }
    }
  }

  console.log('\nBatch 3 MongoDB sync complete.');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
