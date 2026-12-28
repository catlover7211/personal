const card = document.querySelector("[data-card]");
const flip = document.querySelector("[data-flip]");

if (card) {
	const [front, back] = card.querySelectorAll(".face");

	const show = (side) => {
		card.dataset.side = side;
		// 看不到的那一面不能被 Tab 或報讀軟體選到。
		front.inert = side === "back";
		back.inert = side === "front";
		flip.textContent = side === "front" ? "翻到背面" : "翻到正面";
	};
	const turn = () => show(card.dataset.side === "front" ? "back" : "front");

	show("front");
	flip.hidden = false;
	flip.addEventListener("click", turn);
	card.addEventListener("click", (event) => {
		// 點連結，或正在選取背面的文字時，不要翻面。
		if (event.target.closest("a") || !getSelection().isCollapsed) return;
		turn();
	});

	if (matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) {
		const stage = card.parentElement;
		stage.addEventListener("pointermove", (event) => {
			const x = event.clientX / innerWidth - 0.5;
			const y = event.clientY / innerHeight - 0.5;
			card.classList.add("is-tilting");
			card.style.setProperty("--tilt-x", `${-y * 16}deg`);
			card.style.setProperty("--tilt-y", `${x * 22}deg`);
			card.style.setProperty("--shine", `${50 + x * 100}%`);
			card.style.setProperty("--foil", Math.min(1, Math.hypot(x, y) * 2.2));
		});
		document.documentElement.addEventListener("pointerleave", () => {
			card.classList.remove("is-tilting");
			for (const name of ["--tilt-x", "--tilt-y", "--foil"]) card.style.removeProperty(name);
		});
	}

	// 翻面時用慢的動畫，跟著游標傾斜時用快的。
	new MutationObserver(() => card.classList.remove("is-tilting")).observe(card, {
		attributeFilter: ["data-side"],
	});
}
