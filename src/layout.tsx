import type { Child } from "hono/jsx";
import { paint } from "./color.ts";
import { SIZES, photoKey, srcSet } from "./images.ts";
import type { Photo } from "./db.ts";

export const SITE = {
	name: "Catlover",
	origin: "https://catlover.party",
	description: "林晉丞的攝影作品集：校園、舞台、天空和旅行。",
};

export function Page(props: {
	title: string;
	wall: string;
	path?: string;
	image?: Photo | undefined;
	script?: string;
	styles?: string;
	children: Child;
}) {
	return (
		<html lang="zh-Hant-TW">
			<head>
				<meta charset="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<title>{props.title}</title>
				{props.path === undefined ? (
					<meta name="robots" content="noindex" />
				) : (
					<>
						<meta name="description" content={SITE.description} />
						<link rel="canonical" href={SITE.origin + props.path} />
						<meta property="og:title" content={props.title} />
						<meta property="og:description" content={SITE.description} />
						<meta property="og:url" content={SITE.origin + props.path} />
						<meta property="og:type" content="website" />
						{props.image && (
							<meta
								property="og:image"
								content={`${SITE.origin}/photos/${photoKey(props.image.id, "m")}`}
							/>
						)}
						<meta name="twitter:card" content="summary_large_image" />
					</>
				)}
				<link rel="icon" href="/favicon.png" />
				<link
					rel="preload"
					href="/fonts/mantou-0.woff2"
					as="font"
					type="font/woff2"
					crossorigin=""
				/>
				<link rel="stylesheet" href="/fonts/mantou.css" />
				<link rel="stylesheet" href="/site.css" />
				{props.styles && <link rel="stylesheet" href={props.styles} />}
				<script src="/lights.js" />
				{props.script && <script src={props.script} type="module" />}
			</head>
			<body class="paint" style={paint(props.wall)}>
				{props.children}
			</body>
		</html>
	);
}

export function LightSwitch() {
	return (
		<button type="button" class="link" data-light-switch hidden>
			關燈
		</button>
	);
}

export function Picture(props: {
	photo: Photo;
	sizes: string;
	eager?: boolean;
	base?: string;
	class?: string;
}) {
	const { photo, base = "/photos" } = props;
	const scale = Math.min(1, SIZES.m / Math.max(photo.width, photo.height));
	return (
		<img
			class={props.class}
			src={`${base}/${photoKey(photo.id, "m")}`}
			srcset={srcSet(photo, base)}
			sizes={props.sizes}
			width={Math.round(photo.width * scale)}
			height={Math.round(photo.height * scale)}
			alt={photo.alt || photo.caption}
			loading={props.eager ? "eager" : "lazy"}
			fetchpriority={props.eager ? "high" : undefined}
			decoding="async"
		/>
	);
}
