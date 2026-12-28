const cat = document.querySelector("[data-cat]");

if (cat) {
	const eyes = cat.querySelector(".eyes");

	/** 讓貓看向畫面上的某一點。越近，眼珠移動得越少。 */
	const lookAt = (x, y) => {
		const box = cat.querySelector(".iris").getBoundingClientRect();
		const dx = x - box.right;
		const dy = y - (box.top + box.height / 2);
		const distance = Math.hypot(dx, dy) || 1;
		const strength = Math.min(1, distance / 160);
		eyes.style.setProperty("--look-x", `${(dx / distance) * 9 * strength}px`);
		eyes.style.setProperty("--look-y", `${(dy / distance) * 6 * strength}px`);
	};

	addEventListener("pointermove", (event) => lookAt(event.clientX, event.clientY));
	addEventListener("pointerdown", (event) => lookAt(event.clientX, event.clientY));
	addEventListener("focusin", (event) => {
		const box = event.target.getBoundingClientRect();
		lookAt(box.left + box.width / 2, box.top + box.height / 2);
	});

	let timer;
	cat.addEventListener("click", () => {
		clearTimeout(timer);
		cat.classList.add("is-petted");
		timer = setTimeout(() => cat.classList.remove("is-petted"), 1600);
	});
}
