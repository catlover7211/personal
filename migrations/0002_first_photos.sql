-- 原本網站上的 21 張照片。檔案由 scripts/build-seed-photos.mjs 從 photos/ 產生。
INSERT INTO albums (slug, title, wall, position, cover_id) VALUES
	('cse-welcome', '科迎新', '#e8432e', 0, 'cse-welcome-morning'),
	('chsc', '彰化高商', '#f6cf2f', 1, 'chsc-02'),
	('kbc-stage', '社團聯招', '#5a36d6', 2, 'kbc-stage-kbc1'),
	('hanbok', '韓研', '#f4a9c4', 3, 'hanbok-kbc02'),
	('cse-assembly', '科集會', '#7fc8a4', 4, 'cse-assembly-yuyan'),
	('japan', '日本', '#17424a', 5, 'japan-river'),
	('tcivs', '台中高工', '#8cc3ea', 6, 'tcivs-03');

INSERT INTO photos (id, album_slug, width, height, alt, caption, position) VALUES
	('cse-welcome-morning', 'cse-welcome', 1278, 719, '幾個同學在樹下的紅磚地上玩追逐遊戲，前面的人笑著閃開', '早上', 0),
	('cse-welcome-allpic', 'cse-welcome', 1278, 719, '迎新的大家在階梯教室裡合照', '合照', 1),
	('cse-welcome-after', 'cse-welcome', 1278, 719, '大家坐在積水的藍色球場邊，有人正把一桶水潑出去', '下午', 2),
	('chsc-01', 'chsc', 1278, 855, '四個穿制服的學生站在操場跑道上，對著鏡頭比手勢', '', 0),
	('chsc-02', 'chsc', 1936, 1296, '典禮的觀眾席裡，一個學生站起來拿相機拍照', '', 1),
	('chsc-03', 'chsc', 1278, 855, '戴著笑臉花朵氣球的小女孩和其他孩子站在人群前', '', 2),
	('kbc-stage-kbc1', 'kbc-stage', 2940, 1636, '藍色燈光下，七個人在舞台上擺出舞蹈隊形', '', 0),
	('kbc-stage-kbc2', 'kbc-stage', 2940, 1636, '紫色燈光下，四個人在舞台上舉手跳舞', '', 1),
	('kbc-stage-kbc3', 'kbc-stage', 2940, 1636, '粉紅色燈光下，四個人在舞台上交叉雙手站定', '', 2),
	('hanbok-kbc01', 'hanbok', 1198, 674, '三個穿韓服的人站在月夜宮殿的布景前', '', 0),
	('hanbok-kbc02', 'hanbok', 1278, 719, '黑板前，一個人戴著黑紗笠帽、拿著扇子，旁邊的人比 YA', '', 1),
	('hanbok-kbc03', 'hanbok', 1278, 719, '三個穿韓服的人在布景前比手勢', '', 2),
	('cse-assembly-all', 'cse-assembly', 1278, 855, '從後方看坐滿學生的電腦教室，台上有人在講話', '合照', 0),
	('cse-assembly-yuyan', 'cse-assembly', 1278, 855, '拿著麥克風的人站在投影幕前講 CSS', '芋圓', 1),
	('cse-assembly-allfront', 'cse-assembly', 1278, 855, '從講台旁看坐滿學生的電腦教室', '合照', 2),
	('japan-firework', 'japan', 3864, 2178, '夜空中的橘色與白色煙火', '煙火', 0),
	('japan-river', 'japan', 1700, 958, '長曝光下像絲綢一樣的小瀑布，岸邊還有殘雪', '河', 1),
	('japan-skytree', 'japan', 2576, 1452, '夜裡從玻璃往外看到的晴空塔鋼骨', '晴空塔', 2),
	('tcivs-01', 'tcivs', 1936, 1296, '操場積水裡倒映的藍天、白雲和鐵架', '', 0),
	('tcivs-02', 'tcivs', 1936, 1296, '雲層開口處的藍天，一道飛機雲直直劃過', '', 1),
	('tcivs-03', 'tcivs', 1936, 1296, '傍晚的操場上方，大片白雲和藍天', '', 2);

INSERT INTO settings (key, value) VALUES ('hero', 'tcivs-01');
