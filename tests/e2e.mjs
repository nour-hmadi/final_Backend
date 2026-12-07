// End-to-end checks of the API: real requests to a running server, a real MongoDB, a stand-in Cloudinary.
// Started by tests/run.mjs (npm test), which prepares the database and the servers.
//   node tests/e2e.mjs <api url> <backend folder>
import { execFileSync } from "child_process";
import fs from "fs";

const [API, DIR] = process.argv.slice(2);
const uploadsBefore = new Set(fs.readdirSync(`${DIR}/uploads`));   // files already there are not this run's
let passed = 0, failed = 0;
const check = (name, ok, extra = "") => {
  ok ? passed++ : failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  " + extra}`);
};

const call = async (method, path, { token, json, form, headers = {} } = {}) => {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  let body;
  if (json) { h["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  if (form) {
    body = new FormData();
    for (const [k, v] of Object.entries(form)) v instanceof Blob ? body.append(k, v, v.name) : body.append(k, String(v));
  }
  const res = await fetch(API + path, { method, headers: h, body });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data, headers: res.headers };
};
const file = (bytes, type, name) => Object.assign(new Blob([Buffer.alloc(bytes, 1)], { type }), { name });
const png = () => file(2000, "image/png", "photo.png");
const pdf = () => file(3000, "application/pdf", "syllabus.pdf");

// Public content
let r = await call("GET", "/api/content");
check("GET /api/content", r.status === 200 && r.data && typeof r.data === "object", JSON.stringify(r.data)?.slice(0, 100));

// Sign-up
const student = { first_name: "Lea", last_name: "Haddad", email: "lea@test.com", password: "longpassword1",
                  file_number: "123456", phone_number: "+961 70 123 456" };
r = await call("POST", "/api/user/register", { form: { ...student, isTeacher: "true" } });
check("sign-up without photo", r.status === 201, `${r.status} ${JSON.stringify(r.data)}`);
r = await call("POST", "/api/user/register", { form: { ...student, email: "sami@test.com", file_number: "654321", image: png() } });
check("sign-up with photo (upload to Cloudinary)", r.status === 201 && String(JSON.stringify(r.data)).includes("res.cloudinary.com"), `${r.status} ${JSON.stringify(r.data)?.slice(0, 200)}`);
r = await call("POST", "/api/user/register", { form: { ...student, email: "x@test.com", file_number: "111", image: file(100, "text/plain", "a.txt") } });
check("sign-up with a text file as photo is refused (400)", r.status === 400, `${r.status} ${JSON.stringify(r.data)}`);
r = await call("POST", "/api/user/register", { form: { ...student } });
check("same email twice is refused (400)", r.status === 400, `${r.status}`);

// Sign-in
r = await call("POST", "/api/user/login", { json: { email: student.email, password: "wrong-password" } });
check("wrong password (400)", r.status === 400, `${r.status}`);
r = await call("POST", "/api/user/login", { json: { email: student.email, password: student.password } });
const studentToken = r.data?.token, studentId = r.data?._id;
check("student signs in, not a teacher, no password in the answer", r.status === 200 && studentToken && !r.data.isTeacher && !("password" in r.data), JSON.stringify(r.data)?.slice(0, 200));

const out = execFileSync("node", ["make-admin.js", "admin@test.com", "Nadim", "Saliba"], { cwd: DIR, env: process.env }).toString();
const adminPassword = out.match(/save it now\): (\S+)/)?.[1];
r = await call("POST", "/api/user/login", { json: { email: "admin@test.com", password: adminPassword } });
const adminToken = r.data?.token, adminId = r.data?._id;
check("admin signs in", r.status === 200 && r.data.isAdmin === true, `${r.status}`);

// MongoDB operators instead of text
r = await call("POST", "/api/user/login", { json: { email: { $regex: "^admin" }, password: adminPassword } });
check("sign-in with {$regex} instead of an email is refused", r.status === 400, `${r.status}`);
r = await call("POST", "/api/user/check-file-number", { json: { file_number: { $gt: 0 } } });
check("the old file-number lookup is gone (404)", r.status === 404, `${r.status} ${JSON.stringify(r.data)}`);

// Admin-only routes
r = await call("GET", "/api/user", { token: studentToken });
check("student can't list users (403)", r.status === 403, `${r.status}`);
r = await call("GET", "/api/user", { token: adminToken });
check("admin lists users", r.status === 200, `${r.status}`);
r = await call("GET", "/api/user", { token: "not-a-token" });
check("bad token (401)", r.status === 401, `${r.status}`);

// Math Community
r = await call("POST", "/api/posts", { token: studentToken, json: { title: "Limit", description: "Why is $\\lim_{x\\to0}\\frac{\\sin x}{x}=1$? ∑ φ √2" } });
const postId = r.data?._id;
check("student posts a question with LaTeX and symbols", r.status === 201 && r.data.status === false && r.data.description.includes("∑ φ √2"), `${r.status} ${JSON.stringify(r.data)}`);
r = await call("GET", "/api/posts");
check("pending post not public yet", r.status === 200 && !r.data.some((p) => p._id === postId), `${r.status}`);
r = await call("GET", "/api/posts/pending", { token: adminToken });
check("admin sees it in pending", r.status === 200 && r.data.some((p) => p._id === postId), `${r.status}`);
r = await call("PUT", `/api/posts/${postId}`, { token: adminToken, json: { status: true } });
check("admin approves it", r.status === 200 && r.data.status === true, `${r.status}`);
r = await call("POST", "/api/comments", { token: studentToken, json: { postId, description: "Use $\\sin x \\approx x$" } });
check("student replies", r.status === 201 || r.status === 200, `${r.status} ${JSON.stringify(r.data)}`);

// Deactivation
r = await call("PUT", `/api/user/edit/${studentId}`, { token: adminToken, json: { isActive: false } });
check("admin deactivates the student", r.status === 200, `${r.status} ${JSON.stringify(r.data)}`);
r = await call("POST", "/api/posts", { token: studentToken, json: { title: "x", description: "y" } });
check("deactivated student can't post (401)", r.status === 401, `${r.status}`);
r = await call("POST", "/api/user/login", { json: { email: student.email, password: student.password } });
check("deactivated student can't sign in (403)", r.status === 403, `${r.status}`);
r = await call("PUT", `/api/user/edit/${adminId}`, { token: adminToken, json: { isActive: false } });
check("admin can't deactivate their own account (400)", r.status === 400, `${r.status}`);

// News and events
const today = new Date().toISOString().slice(0, 10);
r = await call("POST", "/api/announcements", { token: adminToken, json: { title: "Bad", description: "d", type: "news", startDate: today, visibleUntil: "2000-01-01" } });
check("due date before start is refused (400)", r.status === 400, `${r.status}`);
r = await call("POST", "/api/announcements", { token: adminToken, json: { title: "Registration", description: "d", type: "news", startDate: today, visibleUntil: today, autoHide: true } });
check("admin posts news with a due date", r.status === 201 || r.status === 200, `${r.status} ${JSON.stringify(r.data)}`);
r = await call("GET", "/api/announcements/all", { token: adminToken });
check("admin list has a status", r.status === 200 && JSON.stringify(r.data).includes("visible"), `${r.status} ${JSON.stringify(r.data)?.slice(0, 200)}`);

// Site content and files
r = await call("POST", "/api/content/course", { token: adminToken, form: { year: 1, semester: 1, code: "M101", name: "Analysis", pdf: pdf() } });
check("course with a PDF (raw upload)", (r.status === 201 || r.status === 200) && JSON.stringify(r.data).includes("/raw/upload/"), `${r.status} ${JSON.stringify(r.data)?.slice(0, 200)}`);
r = await call("POST", "/api/content/course", { token: adminToken, form: { year: 1, semester: 1, code: "M102", name: "Algebra", pdf: png() } });
check("an image in the PDF field is refused (400)", r.status === 400, `${r.status} ${JSON.stringify(r.data)}`);
r = await call("POST", "/api/content/course", { token: adminToken, form: { year: 1, code: "M103" } });
check("course with missing fields is refused (400)", r.status === 400, `${r.status}`);
r = await call("PUT", "/api/content/settings", { token: adminToken, json: { heroLead: "Welcome", examRules: "Rule one\nRule two", hacker: "x" } });
check("settings saved, unknown field dropped", r.status === 200 && !JSON.stringify(r.data).includes("hacker"), `${r.status} ${JSON.stringify(r.data)?.slice(0, 200)}`);
r = await call("POST", "/api/gallery", { token: adminToken, form: { title: "Campus", image: png() } });
const photoId = r.data?._id || r.data?.data?._id;
check("gallery photo uploaded", (r.status === 201 || r.status === 200) && photoId, `${r.status} ${JSON.stringify(r.data)?.slice(0, 200)}`);
r = await call("DELETE", `/api/gallery/${photoId}`, { token: adminToken });
check("gallery photo deleted", r.status === 200, `${r.status}`);
r = await call("POST", "/api/gallery", { token: adminToken, form: { title: "Big", image: file(11 * 1024 * 1024, "image/png", "big.png") } });
check("an 11 MB file is refused (400)", r.status === 400, `${r.status} ${JSON.stringify(r.data)}`);
r = await call("POST", "/api/research", { token: adminToken, form: { title: "Paper", description: "d", authors: "A, B", body: "## Intro\nText with $x^2$", image: png(), pdf: pdf() } });
check("research post with picture and PDF", (r.status === 201 || r.status === 200), `${r.status} ${JSON.stringify(r.data)?.slice(0, 200)}`);
const paperId = r.data?._id || r.data?.data?._id;
r = await call("GET", `/api/research/${paperId}`);
check("the full article is saved", r.data?.data?.body?.replace(/\r\n/g, "\n") === "## Intro\nText with $x^2$", JSON.stringify(r.data)?.slice(0, 200));
r = await call("PUT", `/api/research/${paperId}`, { token: adminToken, json: { body: "New text" } });
r = await call("GET", `/api/research/${paperId}`);
check("and can be edited", r.data?.data?.body === "New text", JSON.stringify(r.data)?.slice(0, 200));

// Contact and newsletter
r = await call("POST", "/api/messages", { json: { name: "Rami", email: "rami@test.com", message: "Hello" } });
check("contact message sent", r.status === 201, `${r.status}`);
r = await call("POST", "/api/messages", { json: { name: "Bot", email: "bot@test.com", message: "spam", website: "http://spam" } });
r = await call("GET", "/api/messages", { token: adminToken });
check("robot message (honeypot) not stored", r.status === 200 && r.data.data.length === 1, `${r.status} ${r.data?.data?.length}`);
r = await call("POST", "/api/subscribers", { json: { email: "rami@test.com" } });
check("newsletter sign-up", r.status === 201 || r.status === 200, `${r.status}`);

// Activity
r = await call("GET", "/api/activity/me/top", { token: adminToken });
check("admin's most frequent actions", r.status === 200 && JSON.stringify(r.data).includes("count"), `${r.status} ${JSON.stringify(r.data)?.slice(0, 200)}`);

// Errors and headers
r = await call("GET", "/api/posts/not-an-id");
check("bad id gives 404", r.status === 404, `${r.status}`);
r = await call("GET", "/api/content", { headers: { Origin: "https://evil.example" } });
check("other websites get no CORS permission", !r.headers.get("access-control-allow-origin"), r.headers.get("access-control-allow-origin"));
r = await call("GET", "/api/content", { headers: { Origin: "https://mathdep-portal.netlify.app" } });
check("the live site gets CORS permission", r.headers.get("access-control-allow-origin") === "https://mathdep-portal.netlify.app", `${r.headers.get("access-control-allow-origin")}`);
check("security headers (helmet)", r.headers.get("x-content-type-options") === "nosniff", "");
const leftovers = fs.readdirSync(`${DIR}/uploads`).filter((f) => !uploadsBefore.has(f));
check("no temporary files left in uploads/", leftovers.length === 0, leftovers.join(", "));

// Demo admin (shown on the sign-in page)
execFileSync("node", ["make-demo-admin.js"], { cwd: DIR, env: process.env });
r = await call("POST", "/api/user/login", { json: { email: "admin@example.com", password: "admin123" } });
const demoToken = r.data?.token, demoId = r.data?._id;
check("demo admin signs in", r.status === 200 && r.data.isAdmin === true, `${r.status} ${JSON.stringify(r.data)?.slice(0, 120)}`);
r = await call("POST", "/api/announcements", { token: demoToken, json: { title: "Demo news", description: "d", type: "news", startDate: today } });
check("demo admin has full rights (posts news)", r.status === 201 || r.status === 200, `${r.status}`);
r = await call("PUT", `/api/user/edit/${demoId}`, { token: demoToken, json: { password: "hijacked1" } });
check("nobody can change the demo password (403)", r.status === 403, `${r.status} ${JSON.stringify(r.data)?.slice(0, 120)}`);
r = await call("PUT", `/api/user/edit/${demoId}`, { token: adminToken, form: { email: "x@x.com", image: png() } });
check("not even the real admin, with a photo (403)", r.status === 403, `${r.status}`);
r = await call("PUT", `/api/user/${demoId}/admin`, { token: adminToken, json: { isAdmin: false } });
check("nobody can remove its admin role (403)", r.status === 403, `${r.status}`);
r = await call("DELETE", `/api/user/${demoId}`, { token: adminToken });
check("nobody can delete it (403)", r.status === 403, `${r.status}`);
r = await call("PUT", `/api/user/edit/${studentId}`, { token: demoToken, json: { isActive: true } });
check("demo admin can still edit other users", r.status === 200, `${r.status}`);
r = await call("POST", "/api/user/login", { json: { email: "admin@example.com", password: "admin123" } });
check("demo login still works afterwards", r.status === 200, `${r.status}`);

// Profiles
r = await call("POST", "/api/user/staff", { token: adminToken, json: { first_name: "Rana", last_name: "Khalil", email: "rana@test.com", website: "javascript:alert(1)" } });
check("a javascript: link is refused (400)", r.status === 400, `${r.status} ${JSON.stringify(r.data)?.slice(0, 100)}`);
r = await call("POST", "/api/user/staff", { token: adminToken, json: { first_name: "Rana", last_name: "Khalil", email: "rana@test.com", title: "Professor of Algebra", website: "https://example.edu/rana" } });
const teacherId = r.data?._id || r.data?.data?._id;
check("admin adds a teacher with a website", (r.status === 201 || r.status === 200) && teacherId, `${r.status} ${JSON.stringify(r.data)?.slice(0, 150)}`);
r = await call("PUT", `/api/user/edit/${teacherId}`, { token: adminToken, json: { password: "teacherpass1" } });
check("admin sets the teacher's password", r.status === 200, `${r.status}`);
r = await call("POST", "/api/user/login", { json: { email: "rana@test.com", password: "teacherpass1" } });
const teacherToken = r.data?.token;
check("the teacher signs in", r.status === 200 && teacherToken, `${r.status}`);
r = await call("POST", "/api/user/login", { json: { email: "sami@test.com", password: student.password } });
const samiToken = r.data?.token, samiId = r.data?._id;
check("a second student signs in", r.status === 200, `${r.status}`);
await call("POST", "/api/posts", { token: samiToken, json: { title: "Pending one", description: "waiting" } });
await call("POST", "/api/comments", { token: teacherToken, json: { postId, description: "Good question" } });

r = await call("GET", `/api/profiles/${teacherId}`);
check("visitor: teacher profile with title and website", r.status === 200 && r.data.role === "Teacher" && r.data.title === "Professor of Algebra"
  && r.data.website === "https://example.edu/rana" && r.data.canSeeActivity === true, JSON.stringify(r.data)?.slice(0, 200));
check("no email, phone or file number in a profile", !/email|phone|file_number|password/.test(JSON.stringify(r.data)), JSON.stringify(r.data));
r = await call("GET", `/api/profiles/${teacherId}/activity`);
check("visitor: teacher's replies are public", r.status === 200 && r.data.comments.length === 1 && r.data.comments[0].post?._id === postId, `${r.status} ${JSON.stringify(r.data)?.slice(0, 200)}`);
r = await call("GET", `/api/profiles/${studentId}`);
check("visitor: student profile, activity locked", r.status === 200 && r.data.role === "Student" && r.data.canSeeActivity === false && r.data.website === "", JSON.stringify(r.data)?.slice(0, 200));
r = await call("GET", `/api/profiles/${studentId}/activity`);
check("visitor can't see a student's activity (403)", r.status === 403, `${r.status}`);
r = await call("GET", `/api/profiles/${studentId}/activity`, { token: samiToken });
check("another student can't either (403)", r.status === 403, `${r.status}`);
r = await call("GET", `/api/profiles/${studentId}/activity`, { token: teacherToken });
check("teacher sees the student's posts and replies, in two lists", r.status === 200 && r.data.posts.length === 1 && r.data.comments.length === 1, `${r.status} ${JSON.stringify(r.data)?.slice(0, 200)}`);
r = await call("GET", `/api/profiles/${studentId}/activity`, { token: adminToken });
check("admin sees it too", r.status === 200 && r.data.posts.length === 1, `${r.status}`);
r = await call("GET", `/api/profiles/${samiId}/activity`, { token: samiToken });
check("a student sees their own, pending posts included", r.status === 200 && r.data.posts.some((p) => p.status === false), `${r.status} ${JSON.stringify(r.data)?.slice(0, 200)}`);
r = await call("GET", `/api/profiles/${samiId}`, { token: samiToken });
check("own profile says canEdit", r.data?.canEdit === true && r.data?.canSeeActivity === true, JSON.stringify(r.data)?.slice(0, 200));
r = await call("GET", `/api/profiles/${samiId}`, { token: teacherToken });
check("someone else's profile doesn't", r.data?.canEdit === false, JSON.stringify(r.data)?.slice(0, 200));

r = await call("PUT", "/api/profiles/me", { token: teacherToken, json: { website: "javascript:alert(1)" } });
check("teacher: a javascript: link is refused (400)", r.status === 400, `${r.status}`);
r = await call("PUT", "/api/profiles/me", { token: teacherToken, form: { about: "I teach algebra and number theory.", title: "Associate Professor", website: "https://example.edu/~rana", image: png() } });
check("teacher edits their profile and photo", r.status === 200 && String(r.data.image).includes("res.cloudinary.com"), `${r.status} ${JSON.stringify(r.data)}`);
r = await call("GET", `/api/profiles/${teacherId}`);
check("the changes show on the profile", r.data.about === "I teach algebra and number theory." && r.data.title === "Associate Professor" && r.data.website === "https://example.edu/~rana", JSON.stringify(r.data)?.slice(0, 250));
r = await call("PUT", "/api/profiles/me", { token: samiToken, json: { about: "Second-year student", website: "https://example.com", title: "Professor" } });
r = await call("GET", `/api/profiles/${samiId}`);
check("a student can edit 'about' but not title or website", r.data.about === "Second-year student" && r.data.title === "" && r.data.website === "", JSON.stringify(r.data)?.slice(0, 200));
r = await call("PUT", "/api/profiles/me", { json: { about: "x" } });
check("editing needs a sign-in (401)", r.status === 401, `${r.status}`);
r = await call("GET", "/api/profiles/not-an-id");
check("bad id: 404", r.status === 404, `${r.status}`);
r = await call("GET", "/api/profiles/64b7f0c2a1b2c3d4e5f60718");
check("unknown id: 404", r.status === 404, `${r.status}`);
await call("PUT", `/api/user/edit/${samiId}`, { token: adminToken, json: { isActive: false } });
r = await call("GET", `/api/profiles/${samiId}`);
check("deactivated student: hidden from visitors (404)", r.status === 404, `${r.status}`);
r = await call("GET", `/api/profiles/${samiId}`, { token: teacherToken });
check("but teachers still see it", r.status === 200, `${r.status}`);

// Sign-in limit (last, because it blocks this address)
let codes = [];
for (let i = 0; i < 11; i++) codes.push((await call("POST", "/api/user/login", { json: { email: "admin@test.com", password: "guess" } })).status);
check("11th sign-in attempt is blocked (429)", codes.at(-1) === 429, codes.join(","));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
