import { env } from "cloudflare:workers";

export interface Photo {
	id: string;
	width: number;
	height: number;
	alt: string;
}

export interface Card {
	photo: Photo | undefined;
	/** 頁面底色。 */
	color: string;
	/** 橫式照片裁成直式時要看哪裡，0 是最左邊，100 是最右邊。 */
	focus: number;
}

/** 新照片放在這本相簿。相簿已經不公開，留著是為了保存原本的分類。 */
export const UPLOAD_ALBUM = "card";

export type Setting = "hero" | "color" | "focus";

export async function getCard(): Promise<Card> {
	const [settings, photos] = await env.DB.batch([
		env.DB.prepare("SELECT key, value FROM settings"),
		env.DB.prepare(
			`SELECT id, width, height, alt FROM photos
			WHERE id = (SELECT value FROM settings WHERE key = 'hero')`,
		),
	]);
	const values = new Map(
		(settings.results as { key: Setting; value: string }[]).map((row) => [row.key, row.value]),
	);
	return {
		photo: (photos.results as Photo[])[0],
		color: values.get("color") ?? "#f7b9cf",
		focus: Number(values.get("focus") ?? 50),
	};
}

/** 所有照片，最新上傳的在前面。 */
export async function getPhotos(): Promise<Photo[]> {
	const { results } = await env.DB.prepare(
		"SELECT id, width, height, alt FROM photos ORDER BY rowid DESC",
	).all<Photo>();
	return results;
}

export function setting(key: Setting, value: string): D1PreparedStatement {
	return env.DB.prepare(
		`INSERT INTO settings (key, value) VALUES (?, ?)
		ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
	).bind(key, value);
}
