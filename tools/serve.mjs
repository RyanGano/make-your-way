// Serves the site at http://localhost:8123 the way GitHub Pages does: an address with no file
// behind it, such as /read/gull-rock, gets 404.html.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 8123;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp",
};

const [page, fallback] = await Promise.all(["index.html", "404.html"].map((f) => readFile(path.join(root, f), "utf8")));
if (page !== fallback) console.warn("404.html is out of step with index.html. Copy it over: cp index.html 404.html");

createServer(async (req, res) => {
  let file = "404.html", status = 404, body;
  try {
    const wanted = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    // Nothing hidden (.git, .env) is served.
    if (!/[\\/]\./.test(wanted)) {
      const name = wanted === "/" ? "index.html" : wanted.slice(1);
      body = await readFile(path.join(root, name));
      [file, status] = [name, 200];
    }
  } catch { /* no such file */ }
  body ??= await readFile(path.join(root, "404.html"));
  res.writeHead(status, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
  res.end(body);
}).listen(PORT, "127.0.0.1", () => console.log(`http://localhost:${PORT}`));
