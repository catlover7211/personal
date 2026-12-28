// 沒有 JavaScript 時，點照片會直接打開大圖檔案。
const links = [...document.querySelectorAll("[data-photo]")];
const viewer = document.querySelector(".viewer");
const image = viewer.querySelector("img");
const label = viewer.querySelector("p");
let current = 0;

function show(index) {
	current = (index + links.length) % links.length;
	const link = links[current];
	const thumbnail = link.querySelector("img");
	const caption = link.parentElement.querySelector("figcaption")?.textContent;

	// 大圖還沒下載完之前，先用頁面上已經有的那張墊著。
	image.src = thumbnail.currentSrc || thumbnail.src;
	image.alt = thumbnail.alt;
	image.style.aspectRatio = `${thumbnail.width} / ${thumbnail.height}`;
	label.textContent = [caption, `第 ${current + 1} 張，共 ${links.length} 張`]
		.filter(Boolean)
		.join("　");

	const full = new Image();
	full.src = link.href;
	full.decode().then(
		() => {
			if (links[current] === link) image.src = link.href;
		},
		() => {},
	);
}

for (const [index, link] of links.entries()) {
	link.addEventListener("click", (event) => {
		if (event.metaKey || event.ctrlKey || event.shiftKey) return;
		event.preventDefault();
		show(index);
		viewer.showModal();
	});
}

viewer.addEventListener("click", (event) => {
	const step = event.target.closest("[data-step]");
	if (step) show(current + Number(step.dataset.step));
	else if (event.target.closest("[data-close]") || event.target === viewer) viewer.close();
});

viewer.addEventListener("keydown", (event) => {
	if (event.key === "ArrowLeft") show(current - 1);
	if (event.key === "ArrowRight") show(current + 1);
});

let startX = null;
viewer.addEventListener("touchstart", (event) => {
	startX = event.touches.length === 1 ? event.touches[0].clientX : null;
});
viewer.addEventListener("touchend", (event) => {
	if (startX === null) return;
	const distance = event.changedTouches[0].clientX - startX;
	if (Math.abs(distance) > 50) show(current + (distance < 0 ? 1 : -1));
	startX = null;
});
