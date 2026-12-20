import { createReadStream } from "node:fs";
import { library } from "./library.mjs";

export function player() {
  let lib;
  try {
    lib = library();
  } catch {
    lib = library(null);
  }
  return function handle(req, res, next) {
    const url = req.url?.split("?")[0] || "";
    if (!url.startsWith("/__player/")) return next();
    const refuse = (status) => {
      res.statusCode = status;
      res.end();
    };
    const host = req.headers.host || "";
    if (
      !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress,
      ) ||
      !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host) ||
      (req.headers.origin && req.headers.origin !== "http://" + host) ||
      (req.headers["sec-fetch-site"] &&
        !["same-origin", "none"].includes(req.headers["sec-fetch-site"])) ||
      !["HEAD", "GET"].includes(req.method)
    )
      return refuse(403);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (url === "/__player/catalog") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.end(JSON.stringify(lib.data));
    }
    const file = lib.tracks.get(url);
    if (!file) return refuse(404);
    const size = file.end - file.start + 1;
    let start = 0,
      end = size - 1;
    if (req.headers.range) {
      const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
      if (!m) return refuse(416);
      start = Number(m[1]);
      if (m[2]) end = Math.min(end, Number(m[2]));
      if (start > end) return refuse(416);
      res.statusCode = 206;
      res.setHeader("Content-Range", "bytes " + start + "-" + end + "/" + size);
    }
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Length", end - start + 1);
    res.setHeader("Accept-Ranges", "bytes");
    if (req.method === "HEAD") return res.end();
    const stream = createReadStream(file.file, {
      start: file.start + start,
      end: file.start + end,
    });
    res.on("close", () => stream.destroy());
    stream.on("error", () => res.destroy()).pipe(res);
  };
}
