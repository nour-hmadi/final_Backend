import express from "express";
import controller from "../controllers/profileController.js";
import protect from "../middlewares/authMiddleware.js";
import identify from "../middlewares/identifyMiddleware.js";
import upload from "../middlewares/upload.middleware.js";

const router = express.Router();

router.put("/me", protect, upload.single("image"), controller.updateMyProfile);   // your own profile
router.get("/:id", identify, controller.getProfile);                               // public
router.get("/:id/activity", identify, controller.getActivity);                     // public for teachers; a student's only for teachers, admins and themself

export default router;
