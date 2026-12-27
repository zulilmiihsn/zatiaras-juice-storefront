// Placeholder produk tanpa foto POS: cup asli Zatiaras per warna rasa dan bungkus camilan.
// Jalankan: bun scripts/build-product-placeholders.mjs
import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const OUT = 'static/images/placeholder';
const W = 543;
const H = 900;
const PAD = 40;

// Foto cup yang sudah ada dipakai apa adanya; rasa lain mewarnai ulang isi cup alpukat.
const PHOTOS = ['alpukat', 'mangga', 'jeruk', 'naga', 'stroberi'];
const RECOLOURED = {
	coklat: [146, 96, 64],
	wortel: [246, 126, 34],
	susu: [250, 243, 228],
	anggur: [134, 70, 156],
	krem: [250, 226, 148],
	hijau: [120, 176, 76],
	lemon: [250, 226, 76],
	campur: [255, 170, 205]
};

const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

function hue(r, g, b) {
	const max = Math.max(r, g, b);
	const span = max - Math.min(r, g, b);
	if (!span) return 0;
	if (max === r) return (60 * ((g - b) / span) + 360) % 360;
	return max === g ? 60 * ((b - r) / span) + 120 : 60 * ((r - g) / span) + 240;
}

async function recolour(source, [tr, tg, tb]) {
	const { data } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	// Warna acuan: isi cup di bawah logo.
	const at = (Math.round(H * 0.72) * W + Math.round(W * 0.5)) * 4;
	const refLuma = luma(data[at], data[at + 1], data[at + 2]);
	const refSpan =
		Math.max(data[at], data[at + 1], data[at + 2]) - Math.min(data[at], data[at + 1], data[at + 2]);
	for (let i = 0; i < data.length; i += 4) {
		const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
		const h = hue(r, g, b);
		// Logo magenta dan tutup merah berada di luar rentang hijau, jadi tidak ikut berubah.
		const green = Math.min(1, Math.max(0, (h - 34) / 16)) * Math.min(1, Math.max(0, (150 - h) / 20));
		const span = Math.max(r, g, b) - Math.min(r, g, b);
		const amount = green * Math.min(1, span / refSpan);
		const light = luma(r, g, b);
		const ratio = light / refLuma;
		[tr, tg, tb].forEach((target, channel) => {
			const tinted = ratio <= 1 ? target * ratio : target + (255 - target) * Math.min(1, ratio - 1);
			const neutral = light + (data[i + channel] - light) * (1 - green);
			data[i + channel] = Math.round(neutral + (tinted - neutral) * amount);
		});
	}
	return sharp(data, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
}

async function pouch() {
	const logo = (await readFile('static/home/img/lockup-print.png')).toString('base64');
	const body =
		'M44 40H499C503 40 505 43 504 48C496 150 500 250 512 370C522 480 530 640 520 800C518 838 498 856 462 860C340 872 203 872 81 860C45 856 25 838 23 800C13 640 21 480 31 370C43 250 47 150 39 48C38 43 40 40 44 40Z';
	return sharp(
		Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
	<defs>
		<linearGradient id="foil" x2="1" y2="0">
			<stop stop-color="#b3004f"/><stop offset=".07" stop-color="#e80a72"/><stop offset=".2" stop-color="#ff3d97"/>
			<stop offset=".36" stop-color="#ff1a84"/><stop offset=".68" stop-color="#fb0d7a"/><stop offset=".86" stop-color="#ff4a9e"/>
			<stop offset=".94" stop-color="#e2056c"/><stop offset="1" stop-color="#a80049"/>
		</linearGradient>
		<linearGradient id="fall" x2="0" y2="1">
			<stop stop-color="#7a0036" stop-opacity=".25"/><stop offset=".2" stop-color="#7a0036" stop-opacity="0"/>
			<stop offset=".8" stop-color="#7a0036" stop-opacity="0"/><stop offset="1" stop-color="#7a0036" stop-opacity=".2"/>
		</linearGradient>
		<linearGradient id="cream" x2="1" y2="0">
			<stop stop-color="#e6d3c0"/><stop offset=".12" stop-color="#fff6ea"/><stop offset=".6" stop-color="#fffaf2"/>
			<stop offset=".9" stop-color="#fff1e0"/><stop offset="1" stop-color="#dcc6b2"/>
		</linearGradient>
		<filter id="b6" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
		<filter id="b14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
		<filter id="white"><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"/></filter>
		<clipPath id="shape"><path d="${body}"/></clipPath>
	</defs>
	<g clip-path="url(#shape)">
		<rect width="${W}" height="${H}" fill="url(#foil)"/>
		<path d="M0 640C70 588 138 600 206 640C282 684 330 690 396 640C450 600 500 596 543 618V900H0Z" fill="#c2005a" opacity=".55"/>
		<path d="M0 676C76 622 142 640 214 678C290 718 338 716 404 672C458 636 502 634 543 652V900H0Z" fill="url(#cream)"/>
		<path d="M0 760C90 716 160 742 236 772C318 804 372 786 430 756C476 732 512 732 543 742V900H0Z" fill="#ffb8d6" opacity=".6"/>
		<rect width="${W}" height="${H}" fill="url(#fall)"/>
		<path d="M96 130C80 300 74 480 88 790" stroke="#fff" stroke-width="26" opacity=".34" fill="none" filter="url(#b14)"/>
		<path d="M452 150C470 330 476 520 462 780" stroke="#fff" stroke-width="16" opacity=".3" fill="none" filter="url(#b6)"/>
		<path d="M120 122C150 170 176 186 214 196M420 122C398 164 372 184 336 194M66 236C92 262 104 276 112 312M480 240C458 262 448 282 442 316" stroke="#8d003e" stroke-width="9" opacity=".34" fill="none" filter="url(#b6)" stroke-linecap="round"/>
		<path d="M126 118C156 162 184 178 220 187M414 118C392 156 366 174 330 184" stroke="#fff" stroke-width="5" opacity=".42" fill="none" filter="url(#b6)" stroke-linecap="round"/>
		<path d="M20 806C150 846 392 846 523 806" stroke="#7a0036" stroke-width="7" opacity=".28" fill="none" filter="url(#b6)"/>
		<path d="M20 812C150 852 392 852 523 812" stroke="#fff" stroke-width="3" opacity=".5" fill="none"/>
		<rect y="40" width="${W}" height="70" fill="#8d003e" opacity=".2"/>
		${Array.from({ length: 8 }, (_, i) => `<path d="M30 ${50 + i * 8}H513" stroke="#fff" stroke-width="2.4" opacity=".26"/>`).join('')}
		<path d="M30 112H513" stroke="#7a0036" stroke-width="4" opacity=".3"/>
		<path d="M30 115H513" stroke="#fff" stroke-width="2" opacity=".4"/>
	</g>
	<circle cx="271.5" cy="75" r="15" fill="#6d0031" opacity=".62"/><path d="M257 79A15 15 0 0 0 286 79" stroke="#fff" stroke-width="2.5" opacity=".6" fill="none"/>
	<path d="${body}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2.5"/>
	<image xlink:href="data:image/png;base64,${logo}" x="86" y="350" width="371" height="107" filter="url(#white)"/>
</svg>`)
	)
		.png()
		.toBuffer();
}

// Bayangan dipanggang ke gambar supaya kartu tidak memerlukan filter saat digulir.
async function write(name, art) {
	const size = { width: W + PAD * 2, height: H + PAD * 2 };
	const alpha = (await sharp(art).extractChannel('alpha').raw().toBuffer()).map((a) => a * 0.24);
	const shadow = await sharp({ create: { width: W, height: H, channels: 3, background: '#4a1026' } })
		.joinChannel(alpha, { raw: { width: W, height: H, channels: 1 } })
		.png()
		.toBuffer();
	const cast = await sharp({ create: { ...size, channels: 4, background: '#4a102600' } })
		.composite([{ input: shadow, left: PAD + 8, top: PAD + 14 }])
		.png()
		.toBuffer();
	const image = await sharp(await sharp(cast).blur(11).png().toBuffer())
		.composite([{ input: art, left: PAD, top: PAD }])
		.png()
		.toBuffer();
	await sharp(image).webp({ quality: 82 }).toFile(`${OUT}/${name}-lg.webp`);
	await sharp(image).resize({ height: 440 }).webp({ quality: 74, alphaQuality: 80 }).toFile(`${OUT}/${name}.webp`);
}

await mkdir(OUT, { recursive: true });
for (const name of PHOTOS) await write(name, await readFile(`static/home/img/cup-${name}.webp`));
for (const [name, colour] of Object.entries(RECOLOURED))
	await write(name, await recolour('static/home/img/cup-alpukat.webp', colour));
await write('camilan', await pouch());
