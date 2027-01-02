// Rahasia server: binding dan secret Cloudflare, tanda tangan HMAC, dan pembanding rahasia.
const enc = new TextEncoder();

export function hex(buf: ArrayBuffer): string {
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hmac(secret: string, msg: string): Promise<string> {
	const key = await crypto.subtle.importKey(
		'raw',
		enc.encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	return hex(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}

// Satu-satunya cast dari platform Cloudflare ke ServerEnv.
export function serverEnv(platform: App.Platform | undefined): ServerEnv | undefined {
	return platform?.env as unknown as ServerEnv | undefined;
}

// Perbandingan waktu-tetap untuk string pendek.
export function safeEqual(a: string, b: string): boolean {
	const x = enc.encode(a);
	const y = enc.encode(b);
	let diff = x.length ^ y.length;
	for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
	return diff === 0;
}

export function visitorHmacSecret(env: ServerEnv | undefined): string | undefined {
	const dedicated = env?.VISITOR_HMAC_SECRET?.trim();
	if (dedicated && dedicated.length >= 24) return dedicated;
	const fallback = env?.POS_API_TOKEN?.trim();
	return fallback || undefined;
}

export interface ServerEnv {
	DB?: D1Database;
	STAGING_QRIS_SIM?: string;
	MIDTRANS_ENVIRONMENT?: string;
	MIDTRANS_SERVER_KEY?: string;
	MIDTRANS_MERCHANT_ID?: string;
	PAYMENT_PUBLIC_ORIGIN?: string;
	POS_API_TOKEN?: string; // rahasia bersama dengan ZatiarasPOS (server ke server)
	POS_ANDROID_WEB_INTAKE_OUTLET?: string; // outlet eksplisit, tanpa mode default
	POS_ANDROID_WEB_INTAKE_KEY?: string; // secret opt-in untuk intake Samarinda staging
	POS_MENU_URL?: string; // alamat HTTPS ZatiarasPOS untuk menu hidup
	KIOSK_SESSION_SECRET?: string;
	VISITOR_HMAC_SECRET?: string;
}
