import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const PORT = Number(process.env.DASHBOARD_PORT ?? 3000);
const ROOT = new URL(".", import.meta.url).pathname;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

const server = createServer((req, res) => {
  const pathname = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`).pathname;
  const requested = pathname === "/" ? "/index.html" : pathname;
  const clean = normalize(requested).replace(/^\.+/, "");
  const file = join(ROOT, clean);

  if (!file.startsWith(ROOT) || !existsSync(file)) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const ext = extname(file);
  const mime = MIME[ext] ?? "application/octet-stream";
  const body = readFileSync(file);

  res.writeHead(200, {
    "content-type": mime,
    "cache-control": "no-store"
  });
  res.end(body);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Dashboard available at http://0.0.0.0:${PORT}`);
});
