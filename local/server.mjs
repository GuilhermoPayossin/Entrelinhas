import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { player } from "./player.mjs";
const port = Number(process.env.PORT || 4186);
const local = player();
const types = {
  html: "text/html; charset=utf-8",
  js: "application/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  webp: "image/webp",
  woff2: "font/woff2",
  woff: "font/woff",
};
createServer((req, res) =>
  local(req, res, () => {
    const pathname = req.url.split("?")[0];
    const f = pathname === "/" ? "index.html" : pathname.slice(1);
    const type = types[f.split(".").at(-1)];
    if (type && /^(?:(?:art|assets|wiki)\/)?[\w.-]+$/.test(f)) {
      const file = fileURLToPath(new URL("../dist/" + f, import.meta.url));
      const stat = statSync(file, { throwIfNoEntry: false });
      if (stat?.isFile()) {
        res.writeHead(200, {
          "Content-Type": type,
          "Content-Length": stat.size,
          ...(f.startsWith("wiki/")
            ? {
                "Cache-Control": "private, max-age=3600",
                "Content-Security-Policy":
                  "default-src 'none'; style-src 'unsafe-inline'",
              }
            : {}),
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
        });
        return createReadStream(file)
          .on("error", () => res.destroy())
          .pipe(res);
      }
    }
    res.writeHead(404).end();
  }),
).listen(port, "127.0.0.1", () =>
  console.log("Entrelinhas  http://127.0.0.1:" + port),
);
