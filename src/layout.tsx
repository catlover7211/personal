import type { Child } from "hono/jsx";
import { palette } from "./color.ts";
import type { Photo } from "./db.ts";
import { photoKey, srcSet } from "./images.ts";

export function Page(props: {
	title: string;
	color: string;
	assets: "card" | "admin";
	head?: Child;
	children: Child;
}) {
	return (
		<html lang="zh-Hant-TW">
			<head>
				<meta charset="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<meta name="color-scheme" content="light dark" />
				<title>{props.title}</title>
				{props.head ?? <meta name="robots" content="noindex" />}
				<link rel="icon" href="/favicon.png" />
				<link
					rel="preload"
					href="/fonts/mantou-0.woff2"
					as="font"
					type="font/woff2"
					crossorigin=""
				/>
				<link rel="stylesheet" href="/fonts/mantou.css" />
				<link rel="stylesheet" href="/card.css" />
				{props.assets === "admin" && <link rel="stylesheet" href="/admin.css" />}
				<script src={`/${props.assets}.js`} type="module" />
			</head>
			<body style={palette(props.color)}>{props.children}</body>
		</html>
	);
}

export function Picture(props: {
	photo: Photo;
	sizes: string;
	base?: string;
	lazy?: boolean;
	focus?: number;
}) {
	const { photo, base = "/photos" } = props;
	return (
		<img
			src={`${base}/${photoKey(photo.id, "m")}`}
			srcset={srcSet(photo, base)}
			sizes={props.sizes}
			width={photo.width}
			height={photo.height}
			alt={photo.alt}
			loading={props.lazy ? "lazy" : undefined}
			style={props.focus === undefined ? undefined : `object-position:${props.focus}% 50%`}
			draggable={false}
		/>
	);
}
