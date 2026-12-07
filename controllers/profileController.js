import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import User from "../models/userModel.js";
import Post from "../models/postModel.js";
import Comment from "../models/commentModel.js";
import { uploadFile, deleteFile, discardUploads } from "../utils/files.js";
import checkWebsite, { WEBSITE_ERROR } from "../utils/website.js";

// Profile pages. Everyone sees a person's name, photo and "about" text; teachers also show their title and website.
// The Activities tab (posts and replies) is public for teachers and admins.
// A student's activity is private: only teachers, admins and the student themself can see it.

const isTeacher = (person) => person.isTeacher === true || person.type === "teacher";
const isStaff = (person) => Boolean(person) && (person.isAdmin === true || isTeacher(person));
const isSelf = (viewer, person) => Boolean(viewer) && String(viewer._id) === String(person._id);
const nameOf = (person) => (person.first_name ? `${person.first_name} ${person.last_name}` : person.name || "");
const roleOf = (person) => (isTeacher(person) ? "Teacher" : person.isAdmin ? "Admin" : "Student");

// Who may see this person's posts and replies
const canSeeActivity = (viewer, person) => isStaff(person) || isStaff(viewer) || isSelf(viewer, person);

// The person, or a 404. A deactivated account is visible to teachers and admins only.
const findPerson = async (req, res) => {
  const person = mongoose.isValidObjectId(req.params.id) ? await User.findById(req.params.id).lean() : null;
  if (!person || (person.isActive === false && !isStaff(req.user))) {
    res.status(404);
    throw new Error("This profile doesn't exist");
  }
  return person;
};

// GET /api/profiles/:id (public; a token, if sent, tells who is looking)
const getProfile = asyncHandler(async (req, res) => {
  const person = await findPerson(req, res);
  const teacher = isTeacher(person);
  res.json({
    _id: person._id,
    name: nameOf(person),
    role: roleOf(person),
    image: person.image?.url || "",
    about: person.description || "",
    title: teacher ? person.title || "" : "",
    website: teacher ? person.website || "" : "",
    joined: person.createdAt,
    canSeeActivity: canSeeActivity(req.user, person),
    canEdit: isSelf(req.user, person),
  });
});

// GET /api/profiles/:id/activity: the person's posts and replies, newest first
const getActivity = asyncHandler(async (req, res) => {
  const person = await findPerson(req, res);
  if (!canSeeActivity(req.user, person)) {
    res.status(403);
    throw new Error("Only teachers can see a student's activity");
  }
  // Teachers, admins and the person themself see everything, posts waiting for approval included;
  // anyone else sees only what is already public in the Math Community.
  const full = isStaff(req.user) || isSelf(req.user, person);
  const [posts, comments] = await Promise.all([
    Post.find({ user: person._id, ...(full ? {} : { status: true }) })
      .sort({ createdAt: -1 }).select("title description status createdAt").lean(),
    Comment.find({ user: person._id })
      .sort({ createdAt: -1 }).select("description post createdAt").populate("post", "title status").lean(),
  ]);
  res.json({
    posts,
    comments: comments
      .filter((comment) => full || comment.post?.status === true)
      .map((comment) => ({ ...comment, post: comment.post ? { _id: comment.post._id, title: comment.post.title } : null })),
  });
});

// PUT /api/profiles/me (signed in): your own "about" text and photo; teachers also their title and website
const updateMyProfile = asyncHandler(async (req, res) => {
  const fail = (message) => {
    discardUploads(req);
    res.status(400);
    throw new Error(message);
  };
  const me = await User.findById(req.user._id).lean();
  const changes = {};
  const { about, title, website } = req.body;

  if (about !== undefined) {
    if (String(about).length > 1000) fail("The 'about' text can have 1,000 characters at most");
    changes.description = String(about).trim();
  }
  if (isTeacher(me) && title !== undefined) {
    if (String(title).length > 120) fail("The title can have 120 characters at most");
    changes.title = String(title).trim();
  }
  if (isTeacher(me) && website !== undefined) {
    const checked = checkWebsite(website);
    if (checked === null) fail(WEBSITE_ERROR);
    changes.website = checked;
  }
  if (req.file) {
    changes.image = await uploadFile(req.file, "mathdep/users");
    deleteFile(me.image);
  }

  // updateOne changes only these fields, so older accounts with missing fields can still save
  await User.updateOne({ _id: me._id }, { $set: changes });
  res.json({ message: "Your profile was saved", image: changes.image?.url });
});

export default { getProfile, getActivity, updateMyProfile };
