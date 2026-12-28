import { env } from "cloudflare:workers";

export interface Profile {
	name: string;
	bio: string;
	background: string;
}

/** 貓是黑的，所以底色只提供夠亮的顏色，貓和文字才看得清楚。 */
export const BACKGROUNDS = [
	{ value: "#ffc61a", label: "黃" },
	{ value: "#ff9447", label: "橘" },
	{ value: "#ff9ec4", label: "粉紅" },
	{ value: "#c3a6ff", label: "紫" },
	{ value: "#7cc7ff", label: "藍" },
	{ value: "#6fdcae", label: "綠" },
	{ value: "#c5e84d", label: "黃綠" },
	{ value: "#d7d9dc", label: "灰" },
];

export const LIMITS = { name: 12, bio: 160 };

const DEFAULTS: Profile = {
	name: "林晉丞",
	bio: "在網路上叫 Catlover。會拍照，也打 CTF：全國技能競賽網路安全第 5 名，2024 picoCTF 第 316 名。",
	background: BACKGROUNDS[0].value,
};

export async function getProfile(): Promise<Profile> {
	const { results } = await env.DB.prepare(
		"SELECT key, value FROM settings WHERE key IN ('name', 'bio', 'background')",
	).all<{ key: keyof Profile; value: string }>();
	return { ...DEFAULTS, ...Object.fromEntries(results.map((row) => [row.key, row.value])) };
}

export async function saveProfile(changes: Partial<Profile>): Promise<void> {
	const save = env.DB.prepare(
		`INSERT INTO settings (key, value) VALUES (?, ?)
		ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
	);
	await env.DB.batch(Object.entries(changes).map(([key, value]) => save.bind(key, value)));
}
