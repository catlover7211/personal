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

const CARD = "/admin/api/card";

// 拖動時先在畫面上預覽，放開才儲存。
const previewImage = document.querySelector("[data-preview] img");
const focus = document.querySelector("[name=focus]");
focus.addEventListener("input", () => {
	if (previewImage) previewImage.style.objectPosition = `${focus.value}% 50%`;
});
focus.addEventListener("change", () =>
	run("已儲存", () => send("PATCH", CARD, { focus: Number(focus.value) })),
);

const color = document.querySelector("[name=color]");
color.addEventListener("change", async () => {
	// 其他顏色都是伺服器從底色算出來的，所以重新載入。
	if (await run("已儲存", () => send("PATCH", CARD, { color: color.value }))) location.reload();
});

const alt = document.querySelector("[data-alt]");
alt?.addEventListener("change", () =>
	run("已儲存", () => send("PATCH", alt.dataset.alt, { alt: alt.value })),
);

document.addEventListener("click", async (event) => {
	const button = event.target.closest("button");
	if (button?.dataset.choose) {
		// 每張照片的重點位置不同，換照片時先回到正中間。
		const body = { photo: button.dataset.choose, focus: 50 };
		if (await run("已換上", () => send("PATCH", CARD, body))) {
			scrollTo(0, 0);
			location.reload();
		}
	} else if (button?.dataset.delete) {
		await confirmDelete(button);
	}
});

/** 刪除後救不回來，所以要按第二次才會真的刪。 */
async function confirmDelete(button) {
	if (button.classList.contains("is-armed")) {
		if (await run("已刪除", () => send("DELETE", button.dataset.delete))) {
			button.closest("li").remove();
		}
		return;
	}
	button.textContent = "確定刪除？";
	button.classList.add("is-armed");
	button.addEventListener(
		"blur",
		() => {
			button.textContent = "刪除";
			button.classList.remove("is-armed");
		},
		{ once: true },
	);
	button.focus();
}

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

const picker = document.querySelector("[data-upload] input");
picker.addEventListener("change", async () => {
	const files = [...picker.files];
	picker.disabled = true;
	const failures = [];
	// 一張一張來，手機才不會因為同時解開太多大照片而當掉。
	for (const [index, file] of files.entries()) {
		say(`正在上傳第 ${index + 1} 張，共 ${files.length} 張`);
		clearTimeout(statusTimer);
		await upload("/admin/api/photos", file).catch((error) => failures.push(error.message));
	}
	picker.disabled = false;
	picker.value = "";
	if (failures.length === 0) return location.reload();
	say(
		`${files.length - failures.length} 張已上傳，${failures.length} 張失敗：${failures[0]}`,
		true,
	);
});
