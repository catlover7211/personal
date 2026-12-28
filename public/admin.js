const form = document.querySelector("[data-editor]");
const status = document.querySelector("[data-status]");
const heading = document.querySelector("[data-name]");
const bio = document.querySelector("[data-bio]");

// 邊改邊在旁邊的小卡上預覽，按「儲存」才會更新網站。
form.addEventListener("input", () => {
	const { name, bio: text, background } = Object.fromEntries(new FormData(form));
	heading.textContent = name;
	heading.style.setProperty("--length", Math.max(4, [...name].length));
	bio.textContent = text;
	document.documentElement.style.setProperty("--background", background);
	status.textContent = "還沒儲存";
});

form.addEventListener("submit", async (event) => {
	event.preventDefault();
	status.textContent = "儲存中";
	status.textContent = await save();
});

async function save() {
	let response;
	try {
		// Access 登入過期時會轉址到登入頁，要當成失敗處理。
		response = await fetch("/admin/profile", {
			method: "PUT",
			body: new FormData(form),
			redirect: "manual",
		});
	} catch {
		return "連不上網站，請檢查網路後再試一次。";
	}
	if (response.type === "opaqueredirect") return "登入已過期。請先複製改好的文字，再重新整理登入。";
	return response.ok ? "已儲存，網站更新了" : response.text();
}
