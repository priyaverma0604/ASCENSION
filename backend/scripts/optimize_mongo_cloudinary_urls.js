const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });

function optimizeUrl(url) {
  if (!url || typeof url !== 'string') return url;
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) return url;
  if (url.includes('/image/upload/f_auto') || url.includes('/image/upload/q_auto') || url.includes('f_auto,q_auto')) {
    return url;
  }
  return url.replace('/image/upload/', '/image/upload/f_auto,q_auto/');
}

async function run() {
  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected.');

  const db = mongoose.connection.db;

  // 1. Products
  const products = await db.collection('products').find({}).toArray();
  let updatedProducts = 0;
  for (const p of products) {
    let changed = false;
    let newImage = p.image;
    let newImages = p.images;

    if (p.image) {
      const opt = optimizeUrl(p.image);
      if (opt !== p.image) {
        newImage = opt;
        changed = true;
      }
    }

    if (Array.isArray(p.images) && p.images.length > 0) {
      const mapped = p.images.map(img => optimizeUrl(img));
      if (JSON.stringify(mapped) !== JSON.stringify(p.images)) {
        newImages = mapped;
        changed = true;
      }
    }

    if (changed) {
      await db.collection('products').updateOne(
        { _id: p._id },
        { $set: { image: newImage, images: newImages } }
      );
      updatedProducts++;
    }
  }
  console.log(`Products: updated ${updatedProducts}/${products.length} documents.`);

  // 2. Programs
  const programs = await db.collection('programs').find({}).toArray();
  let updatedPrograms = 0;
  for (const prog of programs) {
    let changed = false;
    let updateFields = {};

    if (prog.image) {
      const opt = optimizeUrl(prog.image);
      if (opt !== prog.image) {
        updateFields.image = opt;
        changed = true;
      }
    }

    if (prog.coverImage) {
      const opt = optimizeUrl(prog.coverImage);
      if (opt !== prog.coverImage) {
        updateFields.coverImage = opt;
        changed = true;
      }
    }

    if (Array.isArray(prog.images) && prog.images.length > 0) {
      const mapped = prog.images.map(img => optimizeUrl(img));
      if (JSON.stringify(mapped) !== JSON.stringify(prog.images)) {
        updateFields.images = mapped;
        changed = true;
      }
    }

    if (changed) {
      await db.collection('programs').updateOne(
        { _id: prog._id },
        { $set: updateFields }
      );
      updatedPrograms++;
    }
  }
  console.log(`Programs: updated ${updatedPrograms}/${programs.length} documents.`);

  // 3. Workshops
  const workshops = await db.collection('workshops').find({}).toArray();
  let updatedWorkshops = 0;
  for (const w of workshops) {
    let changed = false;
    let updateFields = {};
    if (w.image) {
      const opt = optimizeUrl(w.image);
      if (opt !== w.image) {
        updateFields.image = opt;
        changed = true;
      }
    }
    if (changed) {
      await db.collection('workshops').updateOne({ _id: w._id }, { $set: updateFields });
      updatedWorkshops++;
    }
  }
  console.log(`Workshops: updated ${updatedWorkshops}/${workshops.length} documents.`);

  // 4. Webinars
  const webinars = await db.collection('webinars').find({}).toArray();
  let updatedWebinars = 0;
  for (const web of webinars) {
    let changed = false;
    let updateFields = {};
    if (web.coverImage) {
      const opt = optimizeUrl(web.coverImage);
      if (opt !== web.coverImage) {
        updateFields.coverImage = opt;
        changed = true;
      }
    }
    if (web.upiQrCodeImage) {
      const opt = optimizeUrl(web.upiQrCodeImage);
      if (opt !== web.upiQrCodeImage) {
        updateFields.upiQrCodeImage = opt;
        changed = true;
      }
    }
    if (changed) {
      await db.collection('webinars').updateOne({ _id: web._id }, { $set: updateFields });
      updatedWebinars++;
    }
  }
  console.log(`Webinars: updated ${updatedWebinars}/${webinars.length} documents.`);

  // 5. Services
  const services = await db.collection('services').find({}).toArray();
  let updatedServices = 0;
  for (const s of services) {
    let changed = false;
    let updateFields = {};
    if (s.image) {
      const opt = optimizeUrl(s.image);
      if (opt !== s.image) {
        updateFields.image = opt;
        changed = true;
      }
    }
    if (changed) {
      await db.collection('services').updateOne({ _id: s._id }, { $set: updateFields });
      updatedServices++;
    }
  }
  console.log(`Services: updated ${updatedServices}/${services.length} documents.`);

  // 6. Testimonials
  const testimonials = await db.collection('testimonials').find({}).toArray();
  let updatedTestimonials = 0;
  for (const t of testimonials) {
    let changed = false;
    let updateFields = {};
    if (t.image) {
      const opt = optimizeUrl(t.image);
      if (opt !== t.image) {
        updateFields.image = opt;
        changed = true;
      }
    }
    if (changed) {
      await db.collection('testimonials').updateOne({ _id: t._id }, { $set: updateFields });
      updatedTestimonials++;
    }
  }
  console.log(`Testimonials: updated ${updatedTestimonials}/${testimonials.length} documents.`);

  await mongoose.disconnect();
  console.log('MongoDB optimization completed successfully!');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
