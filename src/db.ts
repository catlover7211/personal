import { env } from "cloudflare:workers";

export interface Album {
	slug: string;
	title: string;
	wall: string;
	position: number;
	hidden: number;
	cover_id: string | null;
}

export interface Photo {
	id: string;
	album_slug: string;
	width: number;
	height: number;
	alt: string;
	caption: string;
	position: number;
	hidden: number;
}

export interface AlbumWithPhotos extends Album {
	photos: Photo[];
}

export async function getAlbums(): Promise<AlbumWithPhotos[]> {
	const [albums, photos] = await env.DB.batch([
		env.DB.prepare("SELECT * FROM albums ORDER BY position, slug"),
		env.DB.prepare("SELECT * FROM photos ORDER BY position, id"),
	]);
	const bySlug = Map.groupBy((photos?.results ?? []) as Photo[], (photo) => photo.album_slug);
	return ((albums?.results ?? []) as Album[]).map((album) => ({
		...album,
		photos: bySlug.get(album.slug) ?? [],
	}));
}

/** 訪客看得到的相簿：去掉隱藏的照片，也去掉沒有照片可看的相簿。 */
export async function getPublicAlbums(): Promise<AlbumWithPhotos[]> {
	const albums = await getAlbums();
	return albums
		.filter((album) => !album.hidden)
		.map((album) => ({ ...album, photos: album.photos.filter((photo) => !photo.hidden) }))
		.filter((album) => album.photos.length > 0);
}

export function coverOf(album: AlbumWithPhotos): Photo | undefined {
	return album.photos.find((photo) => photo.id === album.cover_id) ?? album.photos[0];
}

export async function getHeroId(): Promise<string | null> {
	return env.DB.prepare("SELECT value FROM settings WHERE key = 'hero'").first<string>("value");
}

export async function isPublicPhoto(id: string): Promise<boolean> {
	const row = await env.DB.prepare(
		`SELECT 1 AS found FROM photos JOIN albums ON albums.slug = photos.album_slug
		WHERE photos.id = ? AND photos.hidden = 0 AND albums.hidden = 0`,
	)
		.bind(id)
		.first();
	return row !== null;
}
