// 饅頭黑體完整檔有 2.7 MB。這裡把它切成小塊，瀏覽器只會下載畫面上用到的字。
// 第一塊放網站本身常用的字，其餘依字碼切開，所以後台取任何標題都顯示得出來。
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { create } from "fontkit";
import subsetFont from "subset-font";

const OUT = "public/fonts";
const CHUNK = 120;

if (!existsSync(`${OUT}/mantou.css`)) {
	const font = await readFile("fonts/MantouSans-Regular.ttf");
	const all = create(font).characterSet.filter((code) => code >= 0x20);

	const sources = ["migrations/0002_first_photos.sql"];
	for (const file of await readdir("src", { recursive: true })) {
		if (/\.tsx?$/.test(file)) sources.push(`src/${file}`);
	}
	const text = (await Promise.all(sources.map((file) => readFile(file, "utf8")))).join("");
	const used = new Set([...text].map((char) => char.codePointAt(0)));

	const isCommon = (code) => code < 0x7f || used.has(code);
	const rest = all.filter((code) => !isCommon(code));
	const chunks = [all.filter(isCommon)];
	for (let i = 0; i < rest.length; i += CHUNK) chunks.push(rest.slice(i, i + CHUNK));

	await mkdir(OUT, { recursive: true });
	const faces = [];
	for (const [index, codes] of chunks.entries()) {
		const subset = await subsetFont(font, String.fromCodePoint(...codes), {
			targetFormat: "woff2",
		});
		await writeFile(`${OUT}/mantou-${index}.woff2`, subset);
		const range = codes.map((code) => `U+${code.toString(16)}`).join(",");
		faces.push(
			`@font-face{font-family:Mantou;src:url(/fonts/mantou-${index}.woff2) format("woff2");font-display:swap;unicode-range:${range}}`,
		);
	}
	await writeFile(`${OUT}/mantou.css`, faces.join("\n"));
}
