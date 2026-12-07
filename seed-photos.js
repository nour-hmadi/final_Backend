// Adds free stock photos to the Home page pictures and the Gallery.
// All come from Pexels (Pexels License: free to use on a website, no credit needed).
// Cloudinary fetches each photo straight from Pexels, already cropped, so nothing is downloaded here.
// Safe to run again: a photo that is already on the site is skipped.
//   node seed-photos.js
import dotenv from "dotenv";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import Carousel from "./models/carouselModel.js";
import Gallery from "./models/galleryModel.js";

const pexels = (id, width, height) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${width}&h=${height}`;

// The big picture at the top of the Home page: [Pexels photo number, title], cropped to 16:9
const HERO = [
  [356065, "A lecture hall before class"],
  [22690751, "Equations on the blackboard"],
  [9572700, "Studying in the library"],
  [6256258, "Working out a proof"],
];

// The Gallery: [Pexels photo number, title, section], cropped to 4:3 like the Gallery page shows them
const GALLERY = [
  [19199263, "A lecture room in the morning light", "classrooms"],
  [30281236, "A quiet classroom", "classrooms"],
  [6238050, "Writing out a solution", "teaching"],
  [6256066, "Trigonometry and geometry on the board", "teaching"],
  [8197497, "A student at the blackboard", "teaching"],
  [16689057, "Between the library shelves", "library"],
  [3747511, "The reading room", "library"],
  [6684550, "Group study", "student life"],
  [8199659, "Working together in the library", "student life"],
  [267885, "Caps in the air at graduation", "events"],
  [7942484, "The graduation ceremony", "events"],
];

dotenv.config();
cloudinary.config({ cloud_name: process.env.CLOUD_NAME, api_key: process.env.API_KEY, api_secret: process.env.API_SECRET });
await mongoose.connect(process.env.MONGO_URI);

let added = 0, skipped = 0, failed = 0;

// Uploads one photo unless it's already there; `create` saves it in the right collection
const addPhoto = async (Model, id, kind, width, height, create) => {
  const public_id = `mathdep/stock/pexels-${id}-${kind}`;
  if (await Model.exists({ "image.public_id": public_id })) {
    skipped++;
    return;
  }
  try {
    const result = await cloudinary.uploader.upload(pexels(id, width, height), {
      folder: "mathdep/stock", public_id: `pexels-${id}-${kind}`, overwrite: false,
    });
    await create({ public_id: result.public_id, url: result.secure_url });
    added++;
    console.log(`  ✓ ${kind}: ${id}`);
  } catch (error) {
    failed++;
    console.log(`  ✗ ${kind}: ${id} (${error.message || error.error?.message || "upload failed"})`);
  }
};

console.log("Home page pictures:");
for (const [id, title] of HERO) {
  await addPhoto(Carousel, id, "hero", 1920, 1080, (image) => Carousel.create({ image, title }));
}
console.log("Gallery:");
for (const [id, title, section] of GALLERY) {
  await addPhoto(Gallery, id, "gallery", 1600, 1200, (image) => Gallery.create({ image, title, section }));
}

console.log(`\nAdded ${added}, already there ${skipped}, failed ${failed}.`);
await mongoose.disconnect();
