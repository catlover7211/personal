import type { Child } from "hono/jsx";
import type { Profile } from "./profile.ts";

const LINKS = [
	{ label: "Instagram", href: "https://www.instagram.com/e__catt/" },
	{ label: "Discord", href: "https://discord.com/users/706474503328235565" },
	{ label: "Email", href: "mailto:bm963852@gmail.com" },
	{ label: "GitHub", href: "https://github.com/catlover7211" },
];

export function Page(props: { title: string; background: string; head?: Child; children: Child }) {
	return (
		<html lang="zh-Hant-TW" style={`--background:${props.background}`}>
			<head>
				<meta charset="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<meta name="theme-color" content={props.background} />
				<title>{props.title}</title>
				<link rel="icon" href="/cat.svg" type="image/svg+xml" />
				<link
					rel="preload"
					href="/fonts/mantou-0.woff2"
					as="font"
					type="font/woff2"
					crossorigin=""
				/>
				<link rel="stylesheet" href="/fonts/mantou.css" />
				<link rel="stylesheet" href="/card.css" />
				<script src="/cat.js" type="module" />
				{props.head}
			</head>
			<body>{props.children}</body>
		</html>
	);
}

/** 整隻貓是一個按鈕，點牠會瞇起眼睛。 */
function Cat() {
	return (
		<button type="button" class="cat" aria-label="摸摸貓" data-cat>
			<svg viewBox="0 0 368 215" aria-hidden="true">
				<path class="fur" d="M92 186C92 120 150 66 224 66c68 0 116 52 116 120z" />
				<path class="tail" d="M316 170c30 4 34 40 24 66-9 24-2 40 14 38" />
				<path
					class="fur"
					d="M44 58 47 10c1-7 8-9 13-4l30 27c14-4 30-4 44 0l30-27c5-5 12-3 13 4l3 48c7 11 10 24 10 37 0 40-34 66-78 66s-78-26-78-66c0-13 3-26 10-37z"
				/>
				<rect class="fur" x="62" y="142" width="38" height="66" rx="19" />
				<rect class="fur" x="126" y="142" width="38" height="66" rx="19" />
				<g class="eyes">
					<ellipse class="iris" cx="80" cy="88" rx="19" ry="21" />
					<ellipse class="iris" cx="144" cy="88" rx="19" ry="21" />
					<g class="pupils">
						<ellipse class="fur" cx="80" cy="88" rx="7" ry="16" />
						<ellipse class="fur" cx="144" cy="88" rx="7" ry="16" />
					</g>
				</g>
				<path class="happy" d="M62 94q18-22 36 0M126 94q18-22 36 0" />
				<path class="iris" d="M106 112h12l-6 7z" />
			</svg>
		</button>
	);
}

export function nameSize(name: string): string {
	return `--length:${Math.max(4, Array.from(name).length)}`;
}

export function Card(props: { profile: Profile }) {
	const { name, bio } = props.profile;
	return (
		<div class="card">
			<Cat />
			<h1 style={nameSize(name)} data-name>
				{name}
			</h1>
			<p class="bio" data-bio>
				{bio}
			</p>
			<ul class="links">
				{LINKS.map((link) => (
					<li>
						<a href={link.href}>{link.label}</a>
					</li>
				))}
			</ul>
		</div>
	);
}
