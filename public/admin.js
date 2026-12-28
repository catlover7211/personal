const SIZES = { s: 640, m: 1280, l: 2400 };
const status = document.querySelector("[data-status]");
let statusTimer;

function say(message, isError = false) {
	clearTimeout(statusTimer);
	status.textContent = message;
	status.classList.toggle("is-error", isError);
	status.hidden = false;
	if (!isError) statusTimer = setTimeout(() => (status.hidden = true), 2500);
}

async function send(method, url, body) {
	const isForm = body instanceof FormData;
	const response = await fetch(url, {
		method,
		// Access 登入過期時會轉址到登入頁，要當成失敗處理。
		redirect: "manual",
		headers: body && !isForm ? { "Content-Type": "application/json" } : {},
		body: isForm ? body : body && JSON.stringify(body),
	}).catch(() => {
		throw new Error("連不上網站，請檢查網路後再試一次。");
	});
	if (response.type === "opaqueredirect") throw new Error("登入已過期，請重新整理頁面再登入。");
	if (!response.ok) throw new Error(await response.text());
}

/** 執行修改，成功後顯示訊息；失敗時把原因留在畫面上。 */
async function run(message, action) {
	try {
		await action();
		say(message);
		return true;
	} catch (error) {
		say(error.message, true);
		return false;
	}
}

// 文字、顏色、勾選：改完離開欄位就儲存。
document.addEventListener("change", async (event) => {
	const field = event.target.closest("[data-field]");
	if (!field) return;
	const value = field.type === "checkbox" ? field.checked : field.value;
	const { endpoint } = field.closest("[data-endpoint]").dataset;
	const saved = await run("已儲存", () => send("PATCH", endpoint, { [field.name]: value }));
	if (saved && "reload" in field.dataset) location.reload();
});

async function saveOrder(list) {
	const ids = [...list.children].map((item) => item.dataset.id);
	await run("順序已儲存", () => send("PUT", list.dataset.sortable, { ids }));
}

document.addEventListener("click", async (event) => {
	const button = event.target.closest("button");
	if (!button) return;
	const item = button.closest("[data-id]");
	const { move, hide, cover } = button.dataset;

	if (move) {
		const other = move === "-1" ? item.previousElementSibling : item.nextElementSibling;
		if (!other) return;
		if (move === "-1") other.before(item);
		else other.after(item);
		button.focus();
		await saveOrder(item.parentElement);
	} else if (hide) {
		const body = { hidden: hide === "true" };
		if (await run("已儲存", () => send("PATCH", item.dataset.endpoint, body))) location.reload();
	} else if (cover) {
		const body = { cover: item.dataset.id };
		if (await run("已換封面", () => send("PATCH", cover, body))) location.reload();
	} else if ("hero" in button.dataset) {
		const body = { id: item.dataset.id };
		if (await run("已換首頁大圖", () => send("PUT", "/admin/api/hero", body))) location.reload();
	} else if ("delete" in button.dataset) {
		await confirmDelete(button);
	}
});

/** 刪除後救不回來，所以要按第二次才會真的刪。 */
async function confirmDelete(button) {
	if (!button.classList.contains("is-armed")) {
		const label = button.textContent;
		button.textContent = "再按一次就會永久刪除";
		button.classList.add("is-armed");
		button.addEventListener(
			"blur",
			() => {
				button.textContent = label;
				button.classList.remove("is-armed");
			},
			{ once: true },
		);
		button.focus();
		return;
	}
	const target = button.closest("[data-endpoint]");
	if (!(await run("已刪除", () => send("DELETE", target.dataset.endpoint)))) return;
	if (button.dataset.delete) location.href = button.dataset.delete;
	else location.reload();
}

// 電腦上可以直接拖曳排序，手機用「往前」「往後」。
for (const list of document.querySelectorAll("[data-sortable]")) {
	let dragged = null;
	list.addEventListener("dragstart", (event) => {
		if (event.target.closest("input")) return event.preventDefault();
		dragged = event.target.closest("[data-id]");
		event.dataTransfer.effectAllowed = "move";
		dragged.classList.add("is-dragged");
	});
	list.addEventListener("dragover", (event) => {
		if (!dragged) return;
		event.preventDefault();
		const over = event.target.closest("[data-id]");
		if (!over || over === dragged) return;
		const items = [...list.children];
		if (items.indexOf(dragged) < items.indexOf(over)) over.after(dragged);
		else over.before(dragged);
	});
	list.addEventListener("dragend", async () => {
		dragged.classList.remove("is-dragged");
		dragged = null;
		await saveOrder(list);
	});
}

const albumForm = document.querySelector("[data-new-album]");
albumForm?.addEventListener("submit", async (event) => {
	event.preventDefault();
	const album = Object.fromEntries(new FormData(albumForm));
	if (await run("已新增相簿", () => send("POST", "/admin/api/albums", album))) {
		location.href = `/admin/albums/${album.slug}`;
	}
});

async function resize(bitmap, size) {
	const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
	const canvas = document.createElement("canvas");
	canvas.width = Math.round(bitmap.width * scale);
	canvas.height = Math.round(bitmap.height * scale);
	const context = canvas.getContext("2d");
	context.imageSmoothingQuality = "high";
	context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
	if (!blob) throw new Error("瀏覽器沒辦法縮小這張照片，請先縮小再上傳。");
	return blob;
}

async function upload(url, file) {
	const bitmap = await createImageBitmap(file).catch(() => {
		throw new Error(`這個瀏覽器打不開 ${file.name}，請先轉成 JPG 再上傳。`);
	});
	const form = new FormData();
	form.set("width", bitmap.width);
	form.set("height", bitmap.height);
	for (const [name, size] of Object.entries(SIZES)) {
		form.set(name, await resize(bitmap, size), `${name}.jpg`);
	}
	bitmap.close();
	await send("POST", url, form);
}

const drop = document.querySelector("[data-upload]");
if (drop) {
	const input = drop.querySelector("input");

	const uploadAll = async (files) => {
		input.disabled = true;
		const failures = [];
		// 一張一張來，手機才不會因為同時解開太多大照片而當掉。
		for (const [index, file] of files.entries()) {
			say(`正在上傳第 ${index + 1} 張，共 ${files.length} 張`);
			clearTimeout(statusTimer);
			await upload(drop.dataset.upload, file).catch((error) => failures.push(error.message));
		}
		input.disabled = false;
		input.value = "";
		if (failures.length === 0) return location.reload();
		say(
			`${files.length - failures.length} 張已上傳，${failures.length} 張失敗：${failures[0]}`,
			true,
		);
	};

	input.addEventListener("change", () => uploadAll([...input.files]));
	drop.addEventListener("dragover", (event) => {
		event.preventDefault();
		drop.classList.add("is-over");
	});
	drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
	drop.addEventListener("drop", (event) => {
		event.preventDefault();
		drop.classList.remove("is-over");
		const files = [...event.dataTransfer.files].filter((file) => file.type.startsWith("image/"));
		if (files.length > 0 && !input.disabled) uploadAll(files);
	});
}
