// npm test: empties a TEST database, starts a stand-in Cloudinary and the API,
// runs every check in tests/e2e.mjs, then stops both servers.
// Needs MongoDB on localhost:27017 (GitHub Actions starts one), or TEST_MONGO_URI.
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const MONGO_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/mathdep_test";
const PORT = 8123;
const CLOUD_PORT = 9911;

// The tests delete everything in their database, so they refuse anything but a local test database
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(MONGO_URI) || !/test/.test(MONGO_URI)) {
  console.error('Refusing to run: the tests empty their database, so TEST_MONGO_URI must be a local database with "test" in its name.');
  process.exit(1);
}

// These come first, so the values in .env (the real database and Cloudinary) are never used
const env = {
  ...process.env,
  MONGO_URI, PORT: String(PORT), NODE_ENV: "development", JWT_SECRET: "test-secret",
  CLOUD_NAME: "demo", API_KEY: "test", API_SECRET: "test",
  CLOUDINARY_URL: `cloudinary://test:test@demo?upload_prefix=http://127.0.0.1:${CLOUD_PORT}`,
};

await mongoose.connect(MONGO_URI);
await mongoose.connection.dropDatabase();
await mongoose.disconnect();

let serverLog = "";
const cloudinary = spawn("node", ["tests/fake-cloudinary.mjs", String(CLOUD_PORT)], { cwd: root, env, stdio: "ignore" });
const server = spawn("node", ["index.js"], { cwd: root, env });
server.stdout.on("data", (chunk) => { serverLog += chunk; });
server.stderr.on("data", (chunk) => { serverLog += chunk; });
const stop = () => { server.kill(); cloudinary.kill(); };

// Wait for the API to answer (up to 30 seconds)
const api = `http://127.0.0.1:${PORT}`;
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  await new Promise((resolve) => setTimeout(resolve, 500));
  ready = await fetch(`${api}/api/content`).then((res) => res.ok, () => false);
}
if (!ready) {
  stop();
  console.error("The API did not start:\n" + serverLog);
  process.exit(1);
}

const tests = spawn("node", ["tests/e2e.mjs", api, root], { cwd: root, env, stdio: "inherit" });
tests.on("exit", (code) => {
  stop();
  if (code !== 0) console.log("\nServer log:\n" + serverLog.split("\n").slice(-30).join("\n"));
  process.exit(code ?? 1);
});
