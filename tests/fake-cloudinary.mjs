// A stand-in for Cloudinary during the tests: accepts uploads and deletions and answers like the real
// service (same folder/public_id), so the API can be tested without an account or a network.
import http from "http";

const port = Number(process.argv[2] || 9911);

http.createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => { if (body.length < 20000) body += chunk.toString("latin1"); });
  req.on("end", () => {
    const match = req.url.match(/\/v1_1\/([^/]+)\/([^/]+)\/(upload|destroy)/);
    res.setHeader("Content-Type", "application/json");
    if (!match) {
      res.statusCode = 404;
      return res.end(JSON.stringify({ error: { message: "unknown" } }));
    }
    const [, cloud, type, action] = match;
    if (action === "destroy") return res.end(JSON.stringify({ result: "ok" }));
    const field = (name) => (body.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`)) || [])[1];
    const id = field("public_id") ? `${field("folder")}/${field("public_id")}` : `${field("folder") || "test"}/file-${Date.now()}`;
    res.end(JSON.stringify({ public_id: id, resource_type: type, secure_url: `https://res.cloudinary.com/${cloud}/${type}/upload/${id}` }));
  });
}).listen(port);
