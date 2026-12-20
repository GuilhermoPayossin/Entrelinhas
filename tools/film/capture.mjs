import { chromium } from "playwright";
import { staticSite } from "../../local/web.mjs";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
const server = staticSite().listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--mute-audio",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
const page = await browser.newPage({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
});
const el = (s) => page.locator(s);
const session = await page.context().newCDPSession(page);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const load = async (route) => {
  await page.goto(base + "#/" + route);
  await el(route ? ".bubble" : ".cards").waitFor();
  await page.evaluate(() =>
    Promise.all([
      document.fonts.ready,
      ...Array.from(document.images, (im) => im.decode().catch(() => {})),
    ]),
  );
};

const dir = path.resolve(process.env.TAKES || "../studio/takes");
fs.mkdirSync(dir, { recursive: true });
const parts = process.argv.slice(2);
const take = async (name, setup, run) => {
  if (parts.length && !parts.includes(name)) return;
  const frames = [],
    marks = {};
  const folder = path.join(dir, name);
  fs.mkdirSync(folder, { recursive: true });
  await setup();
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.cues = [];
    document.addEventListener(
      "playing",
      (e) => {
        if (e.target.matches("audio[data-main]"))
          window.cues.push({
            t: Date.now() - e.target.currentTime * 1000,
            src: e.target.getAttribute("src"),
          });
      },
      true,
    );
  });
  const frame = ({ data, sessionId, metadata }) => {
    session.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    const time = Math.round(metadata.timestamp * 1000);
    const file = String(frames.length) + ".jpg";
    fs.writeFileSync(path.join(folder, file), Buffer.from(data, "base64"));
    frames.push({ time, file });
  };
  session.on("Page.screencastFrame", frame);
  await session.send("Page.startScreencast", {
    format: "jpeg",
    quality: 93,
    maxWidth: 1920,
    maxHeight: 1080,
    everyNthFrame: 1,
  });
  await sleep(950);
  const start = Date.now();
  const at = async (t) => {
    await sleep(Math.max(0, start + t - Date.now()));
  };
  const mark = (k) => (marks[k] = Date.now());
  try {
    await run(at, mark);
    await sleep(240);
  } finally {
    await session.send("Page.stopScreencast");
    session.off("Page.screencastFrame", frame);
  }
  const cues = await page.evaluate(() => window.cues);
  const now = Date.now();
  console.log(name, {
    frames: frames.length,
    startDelta: frames[0].time - start,
    endDelta: frames.at(-1).time - now,
    marks: Object.fromEntries(
      Object.entries(marks).map(([k, v]) => [k, v - start]),
    ),
    cues: cues.map((c) => Math.round(c.t - start)),
  });
  fs.writeFileSync(
    path.join(folder, "frames.json"),
    JSON.stringify({ start, now, cues, frames, marks }),
  );
};
const btn = (name) => page.getByRole("button", { name, exact: true });
const addPointer = () =>
  page.evaluate(() => {
    const ptr = document.createElement("div");
    ptr.id = "demo-pointer";
    ptr.style.cssText =
      "pointer-events:none;position:fixed;top:-2px;left:-2px;z-index:2147483647;width:29px;height:37px;filter:drop-shadow(1px 2px 2px #0008);transform:translate(-100px,-100px)";
    ptr.innerHTML =
      '<svg viewBox="0 0 32 40"><path d="M2 2L26 23L15 24L22 36L16 39L10 26L2 33Z" fill="#FFF4DB" stroke="#091611" stroke-width="2.1" stroke-linejoin="round"/></svg>';
    document.body.append(ptr);
    document.addEventListener(
      "pointermove",
      (e) => {
        ptr.style.transform =
          "translate(" + e.clientX + "px," + e.clientY + "px)";
      },
      true,
    );
    document.addEventListener(
      "pointerdown",
      () =>
        ptr.firstElementChild.animate(
          [
            { transform: "scale(1)" },
            { transform: "scale(.72)" },
            { transform: "scale(1)" },
          ],
          { duration: 200 },
        ),
      true,
    );
  });
let last = [-25, -25];
async function move(target, ms = 400) {
  const rect = Array.isArray(target) ? null : await target.boundingBox();
  const dest = rect
    ? [rect.x + rect.width * 0.55, rect.y + rect.height * 0.52]
    : target;
  const begin = Date.now();
  while (true) {
    const t = Math.min(1, (Date.now() - begin) / ms),
      q = t * t * (3 - 2 * t);
    const [x, y] = dest.map((v, i) => last[i] + (v - last[i]) * q);
    await page.mouse.move(
      x,
      y -
        Math.sin(q * Math.PI) *
          Math.min(40, Math.abs(dest[0] - last[0]) * 0.12),
    );
    if (t === 1) break;
    await sleep(7);
  }
  last = dest;
}
async function hit(target, ms = 370) {
  await move(target, ms);
  await sleep(50);
  await page.mouse.down();
  await sleep(50);
  await page.mouse.up();
}
const setup = async (route) => {
  await page.goto("about:blank");
  await load(route);
  last = [-30, -30];
  await page.mouse.move(0, 0);
  await addPointer();
};
page.setDefaultTimeout(5200);
page.on("pageerror", (e) => console.log("PAGE", e.message));
try {
  await page.addInitScript(
    () =>
      location.protocol === "http:" &&
      localStorage.setItem(
        "entrelinhas-player",
        JSON.stringify({ autoScenes: false }),
      ),
  );
  await take(
    "start",
    async () => {
      await setup("silver/graves/3/1");
      const assets = fs
        .readdirSync("web/wiki")
        .filter(
          (x) =>
            x.includes("-card.") ||
            x.endsWith("-name-pt.svg") ||
            /^(graves|dynamo|silver|abrams|warden|sinclair)-poster/.test(x),
        );
      await page.evaluate(async (files) => {
        window.cache = await Promise.all(
          files.map(async (f) => {
            const i = new Image();
            i.src = "./wiki/" + f;
            await i.decode();
            return i;
          }),
        );
      }, assets);
      await page.evaluate(async () => {
        const cat = await (await fetch("./catalog.json")).json();
        const audio = document.querySelector("audio[data-main]");
        const second = cat.match_start_necro_werewolf_convo03[1].audio;
        const held = new Audio(second);
        await new Promise((res) => {
          held.onloadedmetadata = res;
          held.load();
        });
        // Pause on the last frame of Silver's response so the next line stays out of the cut.
        const watch = () => {
          if (
            audio.getAttribute("src") === second &&
            audio.duration &&
            audio.duration - audio.currentTime < 0.068
          )
            document.querySelector(".controls button:nth-child(3)").click();
          else requestAnimationFrame(watch);
        };
        requestAnimationFrame(watch);
      });
    },
    async (at, mark) => {
      await at(130);
      await page.keyboard.press("Space");
      await at(2180);
      await hit(el(".duo h1 button").last(), 500);
      await el(".cards").waitFor();
      if ((await page.evaluate(() => window.cues.length)) !== 2)
        throw Error("Expected two lines at opening");
      if (
        (await el(".portrait.selected").getAttribute("data-hero")) !== "graves"
      )
        throw Error("Graves selection");
      mark("grid");
      await at(3630);
      await move(el(".portrait.unavailable").first(), 412);
      await at(4590);
      await hit(el("[data-hero=dynamo]"), 510);
      await el(".confirm:enabled").waitFor();
      await at(6310);
      await el(".confirm").focus();
      await at(7410);
      mark("cut");
      await page.keyboard.press("Enter");
      await el(".chapters").waitFor();
    },
  );
  await take(
    "menus",
    async () => {
      await setup("graves/dynamo/1/1");
      await move([549, 855], 25);
    },
    async (at, mark) => {
      await at(420);
      await hit(el(".index"), 525);
      await el("dialog .entry").last().waitFor();
      await at(1760);
      await move(el("dialog .entry").last(), 500);
      await at(3440);
      mark("menu");
      await el("dialog .entry").last().click();
      await el(".chapters").waitFor();
      await page.keyboard.press("Space");
      await at(3920);
      await hit(btn("Configurações"), 470);
      await at(4820);
      await hit(btn("Atalhos"), 325);
      await at(5440);
      await move(el(".key-row").nth(1), 310);
      await at(6640);
      await page.keyboard.press("Escape");
      await at(7060);
      mark("cut");
    },
  );
  await take(
    "joke",
    async () => {
      await setup("graves/dynamo/3/3");
      await page.keyboard.press("h");
      await el(".clean").waitFor();
    },
    async (at, mark) => {
      await at(150);
      await page.keyboard.press("Space");
      await page.waitForFunction(
        () =>
          document.querySelector("audio[data-main]").ended &&
          location.hash.endsWith("/3/6"),
        null,
        { timeout: 12500 },
      );
      mark("punch");
      await sleep(640);
    },
  );
  await take(
    "mobile",
    async () => {
      await setup("graves/dynamo/3/1");
      await page.evaluate(async () => {
        const stage = document.createElement("div");
        stage.style.cssText =
          "position:fixed;inset:0;z-index:900;display:flex;align-items:center;justify-content:center;gap:105px;background:radial-gradient(ellipse at 50% 108%,#31473b,#10211e 63%,#07110f)";
        document.body.append(stage);
        const labels = ["ENGLISH", "PORTUGUÊS", "ESPAÑOL"];
        for (const [i, lang] of ["en", "pt", "es"].entries()) {
          const item = document.createElement("div");
          item.className = "screen";
          item.style.cssText =
            "display:grid;place-items:center;gap:24px;transition:opacity .45s,translate .62s cubic-bezier(.2,.8,.22,1);opacity:0;translate:0 48px;";
          item.innerHTML =
            '<strong style="letter-spacing:5px;font:600 21px var(--sans);letter-spacing:5px;color:var(--green)">' +
            labels[i] +
            "</strong>";
          const frame = document.createElement("iframe");
          frame.style.cssText =
            "color-scheme:dark;width:390px;height:844px;border:0;outline:1px solid #ebd2a4a6;outline-offset:6px;box-shadow:0 12px 50px #0007;border-radius:28px";
          frame.title = lang;
          localStorage.setItem("entrelinhas-lang", JSON.stringify(lang));
          stage.append(item);
          await new Promise((res) => {
            frame.onload = res;
            frame.src = location.href;
            item.append(frame);
          });
          while (!frame.contentDocument?.querySelector(".pane p"))
            await new Promise(requestAnimationFrame);
          await frame.contentDocument.fonts.ready;
        }
        localStorage.setItem("entrelinhas-lang", JSON.stringify("pt"));
        const center = stage.children[1];
        center.style.opacity = "1";
        center.style.translate = "none";
      });
      console.log(
        "languages",
        await page.evaluate(() =>
          Array.from(document.querySelectorAll("iframe"), (f) =>
            f.contentDocument.querySelector(".pane p").textContent.slice(0, 20),
          ),
        ),
      );
    },
    async (at, mark) => {
      for (const [i, t] of [
        [0, 400],
        [2, 820],
      ]) {
        await at(t);
        await el(".screen")
          .nth(i)
          .evaluate((d) => {
            d.style.opacity = "1";
            d.style.translate = "none";
          });
      }
      await at(4650);
      mark("cut");
    },
  );
  await take(
    "end",
    async () => {
      await setup("");
      await el("[data-hero=graves]").hover();
      await el(".poster.graves").waitFor();
      await page.evaluate(() => {
        document.querySelector("#demo-pointer").remove();
      });
    },
    async (at, mark) => {
      await at(340);
      await page.evaluate(() => {
        const screen = document.createElement("div");
        screen.style.cssText =
          "position:fixed;inset:0;z-index:99;display:flex;align-items:center;padding-left:6.6vw;background:linear-gradient(90deg,#091410 0%,#091410f5 34%,#09141091 48%,transparent 65%)";
        screen.innerHTML =
          '<div><div style="color:var(--green);letter-spacing:.22em;font:700 23px var(--sans);letter-spacing:.22em;">✦ &nbsp; ENTRELINHAS</div><div style="font:142px/.99 var(--block);letter-spacing:-.024em;margin:34px 0 40px">QUAL DUPLA<br>VOCÊ QUER<br>OUVIR?</div><div style="color:var(--gold);font:500 23px var(--sans);">Projeto de fã &nbsp; ✦ &nbsp; Deadlock © Valve</div></div>';
        document.body.append(screen);
        screen.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320 });
        screen.firstChild.animate(
          [
            { opacity: 0, transform: "translateY(25px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 510, easing: "cubic-bezier(.2,.78,.2,1)" },
        );
      });
      await at(3050);
      mark("cut");
    },
  );
} finally {
  await browser.close();
  server.close();
}
