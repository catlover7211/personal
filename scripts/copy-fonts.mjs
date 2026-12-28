// 思源宋體的套件已經把字切成小塊，瀏覽器只會下載畫面上用到的字。這裡只複製網站用的粗細。
import { cp, mkdir, readFile, rm } from "node:fs/promises";

const FROM = "node_modules/@fontsource/noto-serif-tc";
const OUT = "public/fonts";

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const css = await readFile(`${FROM}/900.css`, "utf8");
await Promise.all([
	cp(`${FROM}/900.css`, `${OUT}/noto-serif-tc.css`),
	cp(`${FROM}/LICENSE`, `${OUT}/LICENSE.txt`),
	...css.match(/files\/[^)]+/g).map((file) => cp(`${FROM}/${file}`, `${OUT}/${file}`)),
]);
