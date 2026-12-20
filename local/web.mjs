// Loopback preview for the actual static export. No game imports or proxy.
import { createServer } from "node:http";
import { statSync, createReadStream } from "node:fs";
const types = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  json: "application/json; charset=utf-8",
  mp3: "audio/mpeg",
  webp: "image/webp",
  jpg: "image/jpeg",
  svg: "image/svg+xml",
  woff: "font/woff",
  woff2: "font/woff2",
};
export function staticSite() {
  return createServer((req, res) => {
    if (
      !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || "") ||
      !["GET", "HEAD"].includes(req.method)
    )
      return res.writeHead(403).end();
    let file = req.url.split("?")[0].slice(1) || "index.html";
    const type = types[file.split(".").at(-1)];
    if (!type || !/^(?:(?:assets|wiki|audio)\/)?[\w-][\w.-]+$/.test(file))
      return res.writeHead(404).end();
    const url = new URL("../web/" + file, import.meta.url);
    const stat = statSync(url, { throwIfNoEntry: false });
    if (!stat?.isFile()) return res.writeHead(404).end();
    let start = 0,
      end = stat.size - 1;
    res.setHeader("Content-Type", type);
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Accept-Ranges", "bytes");
    if (req.headers.range) {
      const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
      if (!m || +m[1] > end || (m[2] && +m[2] < +m[1]))
        return res
          .writeHead(416, { "Content-Range": "bytes */" + stat.size })
          .end();
      start = +m[1];
      if (m[2]) end = Math.min(end, +m[2]);
      res.statusCode = 206;
      res.setHeader(
        "Content-Range",
        "bytes " + start + "-" + end + "/" + stat.size,
      );
    }
    res.setHeader("Content-Length", end - start + 1);
    if (req.method === "HEAD") return res.end();
    const stream = createReadStream(url, { start, end });
    res.on("close", () => stream.destroy());
    stream.on("error", () => res.destroy()).pipe(res);
  });
}
if (import.meta.main) {
  const port = Number(process.env.PORT || 4187);
  staticSite().listen(port, "127.0.0.1", () =>
    console.log("Entrelinhas Web  http://127.0.0.1:" + port),
  );
}
