CREATE TABLE albums (
	slug TEXT PRIMARY KEY,
	title TEXT NOT NULL,
	wall TEXT NOT NULL,
	position INTEGER NOT NULL,
	hidden INTEGER NOT NULL DEFAULT 0,
	cover_id TEXT
);

CREATE TABLE photos (
	id TEXT PRIMARY KEY,
	album_slug TEXT NOT NULL REFERENCES albums (slug) ON DELETE CASCADE,
	width INTEGER NOT NULL,
	height INTEGER NOT NULL,
	alt TEXT NOT NULL DEFAULT '',
	caption TEXT NOT NULL DEFAULT '',
	position INTEGER NOT NULL,
	hidden INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX photos_by_album ON photos (album_slug, position);

CREATE TABLE settings (
	key TEXT PRIMARY KEY,
	value TEXT NOT NULL
);
