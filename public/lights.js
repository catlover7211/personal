// 放在 <head> 直接執行，畫面出現前就決定開燈或關燈，才不會閃一下。
const root = document.documentElement;
const saved = localStorage.getItem("lights");
const prefersDark = matchMedia("(prefers-color-scheme: dark)").matches;
root.dataset.lights = saved ?? (prefersDark ? "off" : "on");

document.addEventListener("DOMContentLoaded", () => {
	for (const button of document.querySelectorAll("[data-light-switch]")) {
		const label = () => {
			button.textContent = root.dataset.lights === "off" ? "開燈" : "關燈";
		};
		label();
		button.hidden = false;
		button.addEventListener("click", () => {
			root.dataset.lights = root.dataset.lights === "off" ? "on" : "off";
			localStorage.setItem("lights", root.dataset.lights);
			label();
		});
	}
});
