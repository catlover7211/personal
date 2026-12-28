-- 網站改成一張小卡。相簿不再公開，但資料保留；之後上傳的照片都放在 card 這一本。
INSERT INTO albums (slug, title, wall, position, hidden) VALUES ('card', '小卡', '#f7b9cf', 1000, 1);

INSERT INTO settings (key, value) VALUES ('color', '#f7b9cf'), ('focus', '62');
