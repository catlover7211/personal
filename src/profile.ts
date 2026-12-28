import { env } from "cloudflare:workers";

export interface Profile {
	name: string;
	bio: string;
	background: string;
}

/** 貓和文字是米白色，所以底色只提供夠深的顏色，才看得清楚。 */
export const BACKGROUNDS = [
	{ value: "#741f41", label: "酒紅" },
	{ value: "#8a3324", label: "磚紅" },
	{ value: "#75480f", label: "棕" },
	{ value: "#1f5a43", label: "綠" },
	{ value: "#12565f", label: "青" },
	{ value: "#274b85", label: "藍" },
	{ value: "#52367c", label: "紫" },
	{ value: "#5a5753", label: "灰" },
];

export const LIMITS = { name: 12, bio: 160 };

const DEFAULTS: Profile = {
	name: "林晉丞",
	bio: "TCIVS CSE\nNTUST CS",
	background: BACKGROUNDS[0].value,
};

export async function getProfile(): Promise<Profile> {
	const { results } = await env.DB.prepare(
		"SELECT key, value FROM settings WHERE key IN ('name', 'bio', 'background')",
	).all<{ key: keyof Profile; value: string }>();
	const profile: Profile = {
		...DEFAULTS,
		...Object.fromEntries(results.map((row) => [row.key, row.value])),
	};
	// 以前存的底色可能已經不在選項裡，這時改用預設的底色。
	if (!BACKGROUNDS.some(({ value }) => value === profile.background)) {
		profile.background = DEFAULTS.background;
	}
	return profile;
}

export async function saveProfile(changes: Partial<Profile>): Promise<void> {
	const save = env.DB.prepare(
		`INSERT INTO settings (key, value) VALUES (?, ?)
		ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
	);
	await env.DB.batch(Object.entries(changes).map(([key, value]) => save.bind(key, value)));
}
