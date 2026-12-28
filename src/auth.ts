import { env } from "cloudflare:workers";
import type { MiddlewareHandler } from "hono";
import { createRemoteJWKSet, jwtVerify } from "jose";

let keys: ReturnType<typeof createRemoteJWKSet> | undefined;

/**
 * Cloudflare Access 會先擋下沒登入的人。這裡再驗一次它簽的憑證，
 * 這樣就算 Access 設定被改掉或漏掉某個路徑，後台也不會因此打開。
 */
export const requireAccess =
	(skip: boolean): MiddlewareHandler =>
	async (c, next) => {
		if (skip) return next();

		const issuer = `https://${env.ACCESS_TEAM_DOMAIN}`;
		const token = c.req.header("Cf-Access-Jwt-Assertion");
		if (!env.ACCESS_AUD || !token) return c.text("需要先登入才能進入後台。", 403);

		keys ??= createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
		try {
			await jwtVerify(token, keys, { issuer, audience: env.ACCESS_AUD });
		} catch {
			return c.text("登入已失效，請重新整理頁面再登入一次。", 403);
		}
		return next();
	};

/** 擋掉從其他網站送來的修改要求。 */
export const requireSameOrigin: MiddlewareHandler = async (c, next) => {
	if (c.req.method !== "GET" && c.req.header("Origin") !== new URL(c.req.url).origin) {
		return c.text("這個要求不是從後台送出的。", 403);
	}
	return next();
};
