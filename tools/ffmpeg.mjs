import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Optional portable binary used by the local studio workspace.
const portable = fileURLToPath(
  new URL("../../../../work/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe", import.meta.url)
);
export const ffmpeg = process.env.FFMPEG_PATH || (existsSync(portable) ? portable : "ffmpeg");
