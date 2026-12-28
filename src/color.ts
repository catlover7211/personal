// 後台只需要選一個顏色，文字和深色模式的顏色都從它算出來。

type Rgb = [number, number, number];

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const READABLE = 4.5;

function parse(hex: string): Rgb {
	const value = Number.parseInt(hex.slice(1), 16);
	return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function format(rgb: Rgb): string {
	return `#${rgb.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
}

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
	return [
		from[0] + (to[0] - from[0]) * amount,
		from[1] + (to[1] - from[1]) * amount,
		from[2] + (to[2] - from[2]) * amount,
	];
}

function luminance(rgb: Rgb): number {
	const [r, g, b] = rgb.map((channel) => {
		const value = channel / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	}) as Rgb;
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
	const first = luminance(a) + 0.05;
	const second = luminance(b) + 0.05;
	return Math.max(first, second) / Math.min(first, second);
}

/** 把 color 往 target 混，直到放在 background 上讀得清楚。 */
function readable(color: Rgb, target: Rgb, background: Rgb, start: number): Rgb {
	for (let amount = start; amount < 1; amount += 0.05) {
		const candidate = mix(color, target, amount);
		if (contrast(candidate, background) >= READABLE) return candidate;
	}
	return target;
}

export function isHexColor(value: unknown): value is string {
	return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

/** 淺色和深色模式各一組底色與文字顏色。小卡背面把同一組顏色反過來用。 */
export function palette(hex: string): string {
	const light = parse(hex);
	const target = contrast(light, WHITE) >= contrast(light, BLACK) ? WHITE : BLACK;
	const lightInk = readable(light, target, light, 0.8);
	const dark = mix(light, BLACK, 0.86);
	const darkInk = readable(light, WHITE, dark, 0);
	return `--light:${format(light)};--light-ink:${format(lightInk)};--dark:${format(dark)};--dark-ink:${format(darkInk)}`;
}
