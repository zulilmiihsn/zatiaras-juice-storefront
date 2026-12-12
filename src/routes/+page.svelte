<script lang="ts">
	import { onMount } from 'svelte';
	import '$lib/home/home.css';
	import { MENU, CATEGORIES } from '$lib/data/menu';
	import { FAQ } from '$lib/data/faq';
	import OutletFinder from '$lib/components/OutletFinder.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import { canonical, orgJsonLd, breadcrumbJsonLd, faqJsonLd, jsonLdTag } from '$lib/seo';
	import { makeShim } from '$lib/home/shim.js';
	import { startChoreo } from '$lib/home/choreo.js';

	const title = 'Zatiaras Juice | Pesan Jus & Minuman Buah';
	const desc =
		'Zatiaras Juice. Jus dan minuman buah yang diblender saat dipesan. Pesan online, ambil di outlet terdekat di Samarinda, Berau, dan Balikpapan.';
	const ldOrg = jsonLdTag(orgJsonLd());
	const ldCrumb = jsonLdTag(breadcrumbJsonLd([{ name: 'Home', url: canonical('/') }]));
	const ldFaq = jsonLdTag(faqJsonLd(FAQ));

	// Kunci gerak -> menu resmi. Urutan "Paling sering dipesan" dari pemilik: Jus Alpukat, Alpukat Kocok, Jus Mangga.
	const SLUG: Record<string, string> = {
		alpukat: 'jus-alpukat',
		kocok: 'hero-signature',
		mangga: 'jus-mangga',
		stroberi: 'jus-stroberi'
	};
	const hero = [
		{ n: 'Jus Alpukat', k: 'alpukat' },
		{ n: 'Jus Mangga', k: 'mangga' },
		{ n: 'Jus Stroberi', k: 'stroberi' }
	];
	const favs = [{ k: 'alpukat' }, { k: 'kocok' }, { k: 'mangga' }];

	function item(k: string) {
		return MENU.find((m) => m.slug === SLUG[k]);
	}
	const F: Record<
		string,
		{
			n: string;
			c: string;
			t: string;
			disc: string;
			tint: string;
			cup: string;
		}
	> = {
		alpukat: {
			n: 'Jus Alpukat',
			c: '',
			t: item('alpukat')?.description ?? '',
			disc: '#FF1081',
			tint: '#9AC43C',
			cup: 'alpukat'
		},
		kocok: {
			n: 'Alpukat Kocok',
			c: '',
			t: item('kocok')?.description ?? '',
			disc: '#173C35',
			tint: '#9AC43C',
			cup: 'alpukat'
		},
		mangga: {
			n: 'Jus Mangga',
			c: '',
			t: item('mangga')?.description ?? '',
			disc: '#FF1081',
			tint: '#F4A629',
			cup: 'mangga'
		},
		stroberi: {
			n: 'Jus Stroberi',
			c: '',
			t: item('stroberi')?.description ?? '',
			disc: '#173C35',
			tint: '#F45B45',
			cup: 'stroberi'
		}
	};

	let root: HTMLElement;
	onMount(() => {
		const sh = makeShim(root);
		startChoreo(root, { F, hero, slugs: SLUG }, sh);
		// 3D dimuat setelah halaman tampil; perangkat lemah tetap memakai foto cup.
		void import('$lib/home/graphics.js')
			.then(({ startHomeGraphics }) => startHomeGraphics(sh))
			.catch(() => {});
		return () => sh.destroy();
	});
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={desc} />
	<link rel="canonical" href={canonical('/')} />
	{@html ldOrg}
	{@html ldCrumb}
	{@html ldFaq}
</svelte:head>

<div class="zh" bind:this={root}>
	<a class="skip" href="#favorit">Langsung ke menu favorit</a>
	<canvas id="cup3d" aria-hidden="true"></canvas>
	<div id="cupclip" aria-hidden="true">
		<div id="cupfx">
			<img
				id="cupA"
				src="/home/img/cup-alpukat.webp"
				alt=""
				width="543"
				height="900"
				fetchpriority="high"
			/><img id="cupB" src="/home/img/cup-alpukat.webp" alt="" width="543" height="900" />
		</div>
	</div>
	<svg width="0" height="0" style="position:absolute" aria-hidden="true"
		><symbol id="lockup" viewBox="0 0 970.46 277.351"
			><g transform="translate(-55.8 -408.794)">
				<path
					d="M143.133,513.231c-5.307,8.052-10.664,16.072-15.909,24.165-6.663,10.28-13.452,20.489-19.771,30.979a56.37,56.37,0,0,0-7.509,22.157c-1.765,14,5.025,26.444,18.352,33.819,10.029,5.549,21.035,7.551,32.275,8.132,19.354,1,38.013-1.9,55.22-11.376a85.161,85.161,0,0,0,9.837-6.708c1.306-.981,2.216-2.49,3.963-4.525-2.318-.3-3.7-.605-5.08-.636-10.109-.227-20.239-.078-30.323-.693a56.916,56.916,0,0,1-22.635-6c-12.748-6.527-17.154-18.075-11.864-31.394,4.426-11.145,11.684-20.493,19.176-29.681,8.154-10,16.668-19.741,24.233-30.168a60.957,60.957,0,0,0,8.873-18.111c4.6-15.454-4.517-30.657-20.988-35.214a87.593,87.593,0,0,0-21.579-3.3c-21.52-.375-43.052-.042-64.58.011-.753,0-1.506-.025-2.26-.05-13.608-.449-21.091-6.654-23.68-20.03-.489-2.529-1.537-3.525-3.88-4.241-5.662-1.729-9.109-5.712-9.2-10.041-.089-4.122,3.521-8.5,9.067-10.147a33.979,33.979,0,0,1,9.519-1.3q73.791-.1,147.582-.026c11.3,0,22.611-.184,33.906.107a33.159,33.159,0,0,1,10.567,2.338,9.792,9.792,0,0,1,.552,18.3c-3.9,1.563-4.587,4.19-5.032,7.853a156.024,156.024,0,0,1-25.92,69.714c-10.589,15.636-23.057,29.714-35.253,44.04a167.864,167.864,0,0,0-10.73,13.7,26.84,26.84,0,0,0-3.773,8.786,11.409,11.409,0,0,0,8.676,13.751,30.354,30.354,0,0,0,7.028.764c8.826.007,17.652-.151,26.479-.218,9.965-.075,15.278,4.7,15.122,14.652a105.439,105.439,0,0,1-2.336,19.154c-2.047,10.1-4.682,20.085-7.055,30.12-4.547,19.225-17.5,28.652-36.344,31.585A234.979,234.979,0,0,1,146.34,685.6c-11.119-.723-22.172-2.615-33.212-4.267-2.808-.42-5.5-1.809-8.167-2.942-8.923-3.794-13.811-11-16.446-19.951-4.332-14.713-5.862-29.915-7.727-45.058-2.332-18.934,4.743-35.024,15.259-49.971,10.691-15.194,24.216-27.913,36.9-41.359,3.024-3.2,5.909-6.539,8.858-9.814Z"
				/>
				<path
					d="M748.1,531.431c0-12.362-.023-24.724.007-37.086.023-9.337,5.281-14.658,14.595-14.675,12.375-.023,24.756-.171,37.122.178A38.507,38.507,0,0,1,823.7,488.46c8.971,7.41,11.047,17.542,9.886,28.586-1.1,10.494-5.751,19.028-14.5,25.121-2.654,1.848-2.173,3.932-.75,6.117,3.576,5.493,6.917,11.176,10.918,16.347,4.874,6.3,1.014,16.175-8.4,16.894a56.162,56.162,0,0,1-9.67-.053,13.464,13.464,0,0,1-10.64-6.973c-4.01-6.742-8.084-13.445-12.141-20.159-.5-.826-.879-1.965-1.627-2.346-1.519-.773-3.477-1.862-4.832-1.446a5.5,5.5,0,0,0-3.1,3.885,97.021,97.021,0,0,0-.235,12.232c.169,11.066-3.584,14.9-14.8,14.957-1.291.006-2.584.027-3.874-.014-7.172-.229-11.634-4.65-11.747-11.8-.1-6.449-.061-12.9-.071-19.349q-.014-9.514,0-19.028Zm40.862-4.8c.538,0,1.076,0,1.614,0,9.742.042,13.808-4.612,12.379-14.171a8.636,8.636,0,0,0-7.233-7.651,28.6,28.6,0,0,0-5.133-.469c-10.608-.176-12,1.183-12.09,11.657C778.413,525.5,779.483,526.588,788.959,526.629Z"
				/>
				<path
					d="M687.456,479.6c5.41-.118,10.912-.419,15.176,3.8a15.475,15.475,0,0,1,3.572,4.865c10.344,25.366,20.4,50.852,30.908,76.148,4.365,10.506-2.775,18-12.053,17.315-2.464-.182-4.951-.144-7.425-.1-5.334.093-9-2.463-11.346-7.074-.926-1.818-1.7-3.714-2.51-5.588a8.434,8.434,0,0,0-8.035-5.481c-5.917-.121-11.842-.137-17.758.016-3.994.1-6.451,2.637-8.072,6.044-.783,1.647-1.3,3.421-2.106,5.056-2.179,4.43-5.729,6.9-10.73,7.013-3.55.077-7.108.092-10.655-.04-8.2-.3-13.079-7.557-9.949-15.17,8.128-19.768,16.448-39.456,24.678-59.181,2.4-5.749,4.861-11.475,7.1-17.287,2.785-7.231,7.886-10.735,15.655-10.339C685.086,479.654,686.272,479.6,687.456,479.6Zm-.35,33.671c-.834.991-1.293,1.331-1.472,1.782-2.359,5.972-4.715,11.945-6.966,17.958a3.975,3.975,0,0,0,0,2.778c2.153,4.638,6.458,3.339,10.15,3.322,2.866-.013,5.336-1.274,5.9-4.414a8.455,8.455,0,0,0-.579-4.055c-1.559-4.445-3.243-8.848-4.949-13.24C688.706,516.156,687.987,515,687.106,513.273Z"
				/>
				<path
					d="M484.549,581.62c-1.614,0-3.227.019-4.84,0a11.539,11.539,0,0,1-10.464-6.382,45.338,45.338,0,0,1-2.375-5.285c-1.763-4.4-4.988-6.552-9.722-6.537-5.163.016-10.326-.017-15.489-.019-4.759,0-7.9,2.338-9.64,6.683-.6,1.5-1.081,3.038-1.748,4.5a11.125,11.125,0,0,1-10.058,6.938,92.819,92.819,0,0,1-11.288-.032c-7.96-.55-12.382-7.223-9.5-14.653,4.033-10.405,8.389-20.685,12.666-30.994,6.459-15.569,13.019-31.1,19.432-46.683,2.58-6.273,7.039-9.555,13.856-9.531,3.978.014,7.974-.158,11.929.165,5.337.437,9.364,3.146,11.419,8.2,10.485,25.767,20.986,51.527,31.232,77.389a14.919,14.919,0,0,1,.46,8.98c-1.278,4.466-5.032,6.821-9.74,7.206-2.03.165-4.084.028-6.127.028Zm-34.673-67.88c-.762.612-1.238.8-1.369,1.129-2.476,6.159-5.08,12.276-7.274,18.536-.924,2.636.969,5.115,3.977,5.518a26.877,26.877,0,0,0,7.689-.014c3.728-.591,5.289-3.587,4.067-7.183-1.449-4.266-2.928-8.524-4.518-12.74C451.794,517.25,450.818,515.636,449.876,513.74Z"
				/>
				<path
					d="M893.834,479.753c2.259,0,4.53-.148,6.776.029,5.511.436,9.69,3.169,11.751,8.27q15.63,38.7,30.975,77.521c3.31,8.384-1.859,15.771-10.91,16.016-3.011.082-6.027.029-9.04-.023-5.25-.091-9.538-2.319-11.008-7.37-2.572-8.843-8.171-11.931-16.952-10.858-3.394.414-6.881.007-10.324.078a9.5,9.5,0,0,0-9.379,6.568,44.707,44.707,0,0,1-2.19,5.361,11.216,11.216,0,0,1-10.163,6.3c-3.443.065-6.894.1-10.33-.066-8.491-.421-13.2-7.5-9.978-15.333,8.435-20.467,17.049-40.86,25.588-61.283,2.322-5.553,4.669-11.1,6.936-16.67,2.4-5.892,6.847-8.578,13.082-8.6,1.722,0,3.444,0,5.166,0Zm-1.243,59.3.052.369a25.659,25.659,0,0,0,5.3-1.088c2.389-1.026,3.738-2.981,2.783-5.729q-2.961-8.52-6.108-16.974c-.228-.614-.9-1.428-1.418-1.467s-1.355.688-1.581,1.264c-2.274,5.8-4.638,11.571-6.58,17.482-1.073,3.269.851,5.642,4.334,6.12A23.855,23.855,0,0,0,892.591,539.055Z"
				/>
				<path
					d="M347,581.613c-9.685,0-19.371.054-29.055-.017-7.754-.058-12.416-4.867-13.1-12.562a25.777,25.777,0,0,1,7.741-21.594c10.592-10.843,20.739-22.121,31.069-33.22a20.5,20.5,0,0,0,1.708-1.932c1.895-2.631,1-4.84-2.166-5.312a25.022,25.022,0,0,0-3.542-.167c-7.641-.046-15.282-.038-22.922-.117-6.869-.07-10.7-3.457-11.14-10.3-.2-3.157-.2-6.594.842-9.5a10.58,10.58,0,0,1,10.474-7.223c19.693-.117,39.387-.262,59.079-.107,8.364.066,13.214,5.651,13.639,14.029.4,7.774-2.554,14.065-7.725,19.476-10.7,11.195-21.5,22.292-32.262,33.429-.374.386-.932.693-1.111,1.151-.585,1.5-1.791,3.363-1.324,4.5.475,1.154,2.593,2.1,4.091,2.271a82.757,82.757,0,0,0,9.351.145c5.488.007,10.977-.058,16.465.015,7.617.1,11.5,3.96,11.712,11.506.039,1.4.053,2.8,0,4.192-.239,6.909-4.5,11.206-11.476,11.279-10.115.105-20.232.027-30.348.027Z"
				/>
				<path
					d="M982.071,584.611c-7.253-1.42-14.524-2.755-21.753-4.292-4.441-.945-6.982-3.985-7.105-8.428a40.416,40.416,0,0,1,.951-11.732c1.375-4.971,5.953-7.045,11.006-5.845,3.974.943,7.878,2.247,11.892,2.937a39.525,39.525,0,0,0,9.594.452,7.272,7.272,0,0,0,6.862-5.839c.476-2.862-1.162-5.524-4.973-7.038-3.481-1.382-7.27-2-10.726-3.434-4.932-2.041-10.245-3.776-14.412-6.936-15.7-11.9-15.113-36.183.709-47.937,10.563-7.848,22.6-9.464,35.244-8.444,4.6.372,9.189,1.033,13.758,1.722,6.529.985,9.6,4.622,9.565,11.143-.009,1.826-.034,3.661-.224,5.474-.809,7.735-5.7,11.446-13.386,10.035-3.911-.718-7.73-1.99-11.656-2.562a29.094,29.094,0,0,0-8.276.1,5.5,5.5,0,0,0-4.933,5.2c-.328,3.051,1.358,4.994,3.948,5.97,4.519,1.7,9.183,3.017,13.722,4.67,8.028,2.923,15.3,7.044,20.036,14.454,9.264,14.482,3.077,36.087-12.494,44.267C1000.862,583.039,991.683,584.164,982.071,584.611Z"
				/>
				<path
					d="M537.636,479.611c9.683,0,19.366-.029,29.048.008,8,.031,12.6,4.613,12.615,12.627a31.83,31.83,0,0,1-.57,6.711,9.332,9.332,0,0,1-8.524,7.587c-2.667.277-5.368.259-8.055.312-6.834.133-9.377,2.651-9.38,9.4q-.012,25.956,0,51.911c.006,8.6-4.714,13.377-13.32,13.419-2.151.01-4.306.045-6.455-.04-7-.278-11.63-4.986-11.645-12-.04-17.841.008-35.682,0-53.523,0-6.753-2.359-9.1-9.122-9.211-2.043-.032-4.09.023-6.132-.046-6.182-.21-9.5-3.375-9.971-9.568-.153-2.032-.122-4.082-.091-6.123.105-6.94,4.252-11.292,11.267-11.4,10.111-.149,20.225-.038,30.339-.038Z"
				/>
				<path
					d="M623.868,530.288q0,17.721,0,35.444c.01,11.824-4.074,15.955-15.8,15.951-1.5,0-3.011.01-4.515-.033-7.6-.218-12.246-4.8-12.268-12.427-.068-23.092-.034-46.185-.041-69.278,0-2.685-.051-5.371-.01-8.055.107-6.985,4.537-11.742,11.53-12.19a78.771,78.771,0,0,1,9.669-.034c6.822.4,11.354,5.147,11.393,11.955.073,12.888.021,25.778.021,38.667Z"
				/>
				<path
					d="M608.593,626.4c-.26,4.814-.007,9.724-.889,14.421-1.826,9.726-9.747,15.043-20.866,14.684-9.943-.322-17.233-6.132-18.11-15.791-.783-8.627-.4-17.373-.253-26.062.057-3.308,2.752-5.189,6.247-5.112,3.564.078,5.912,1.9,6.062,5.333.262,6,.191,12.024.256,18.037.018,1.611-.042,3.226.047,4.832.249,4.485,2.387,6.794,6.389,7,4.542.229,7.921-2.033,8.149-6.384.388-7.387.149-14.806.231-22.212.049-4.395,2.459-6.762,6.522-6.551,3.691.192,5.772,2.142,5.9,5.877.133,3.969.03,7.947.03,11.921Z"
				/>
				<path
					d="M783.617,631.566c0-5.267-.019-10.535.006-15.8.022-4.672,1.984-6.85,6.54-6.938,6.67-.13,13.344-.141,20.015-.087,3.748.031,5.587,1.853,5.583,5.186,0,3.271-1.581,4.887-5.325,5.069-3.435.168-6.883.1-10.326.109-2.4,0-3.865.821-3.862,3.562,0,2.676,1.278,3.644,3.784,3.6q3.711-.073,7.424.059c3.509.127,5.065,1.667,5.072,4.873.006,3.232-1.48,4.767-5.024,4.935-2.577.122-5.163.023-7.745.059-2.55.035-3.6,1.308-3.524,3.891.076,2.559.852,4.131,3.705,4.115,3.55-.021,7.1-.022,10.651.122,3.912.158,5.78,1.868,5.8,5.042.022,3.213-1.835,5.245-5.561,5.351-6.882.2-13.776.26-20.656.075-4.491-.121-6.525-2.587-6.531-7.091q-.012-8.062,0-16.125Z"
				/>
				<path
					d="M706.13,632.032c-.107-16.045,14.521-28.9,33.259-22.417,4.016,1.389,5.377,4.018,4.2,7.378-1.108,3.168-3.756,4.355-7.636,3.1-5.133-1.657-9.959-1.587-13.483,2.958-3.617,4.665-3.6,10.02-1.317,15.279,1.706,3.933,6.162,6.041,10.778,5.383,1.589-.226,3.133-.757,4.705-1.117,3.35-.765,5.989.378,7,3.006a5.958,5.958,0,0,1-2.892,7.414c-12.667,7.326-30.578-.4-33.762-14.613C706.516,636.322,706.405,634.158,706.13,632.032Z"
				/>
				<path
					d="M527.608,626.973c0,3.757.109,7.518-.02,11.271-.411,11.968-11.15,19.748-22.678,16.5-3.809-1.074-5.444-3.469-4.871-7.137.468-3,2.523-4.247,6.587-4,6.226.371,8.168-1.387,8.233-7.677.07-6.763.006-13.527.038-20.29.023-4.775,2.172-7.127,6.376-7.08,4.093.045,6.387,2.615,6.385,7.146q0,5.635,0,11.272Z"
				/>
				<path
					d="M652.341,631.941c0-5.694-.057-11.388.018-17.081.057-4.225,2.141-6.293,6.056-6.26,4.143.034,6.6,2.26,6.608,6.262.034,11.173.041,22.346-.067,33.518-.047,4.878-3.5,7.482-8.2,6.458-2.95-.644-4.512-2.678-4.539-6.137-.045-5.586-.012-11.173-.012-16.759Z"
				/>
			</g></symbol
		>
		<symbol id="zcup" viewBox="0 0 240 277.351"
			><g transform="translate(-55.8 -408.794)"
				><path
					d="M143.133,513.231c-5.307,8.052-10.664,16.072-15.909,24.165-6.663,10.28-13.452,20.489-19.771,30.979a56.37,56.37,0,0,0-7.509,22.157c-1.765,14,5.025,26.444,18.352,33.819,10.029,5.549,21.035,7.551,32.275,8.132,19.354,1,38.013-1.9,55.22-11.376a85.161,85.161,0,0,0,9.837-6.708c1.306-.981,2.216-2.49,3.963-4.525-2.318-.3-3.7-.605-5.08-.636-10.109-.227-20.239-.078-30.323-.693a56.916,56.916,0,0,1-22.635-6c-12.748-6.527-17.154-18.075-11.864-31.394,4.426-11.145,11.684-20.493,19.176-29.681,8.154-10,16.668-19.741,24.233-30.168a60.957,60.957,0,0,0,8.873-18.111c4.6-15.454-4.517-30.657-20.988-35.214a87.593,87.593,0,0,0-21.579-3.3c-21.52-.375-43.052-.042-64.58.011-.753,0-1.506-.025-2.26-.05-13.608-.449-21.091-6.654-23.68-20.03-.489-2.529-1.537-3.525-3.88-4.241-5.662-1.729-9.109-5.712-9.2-10.041-.089-4.122,3.521-8.5,9.067-10.147a33.979,33.979,0,0,1,9.519-1.3q73.791-.1,147.582-.026c11.3,0,22.611-.184,33.906.107a33.159,33.159,0,0,1,10.567,2.338,9.792,9.792,0,0,1,.552,18.3c-3.9,1.563-4.587,4.19-5.032,7.853a156.024,156.024,0,0,1-25.92,69.714c-10.589,15.636-23.057,29.714-35.253,44.04a167.864,167.864,0,0,0-10.73,13.7,26.84,26.84,0,0,0-3.773,8.786,11.409,11.409,0,0,0,8.676,13.751,30.354,30.354,0,0,0,7.028.764c8.826.007,17.652-.151,26.479-.218,9.965-.075,15.278,4.7,15.122,14.652a105.439,105.439,0,0,1-2.336,19.154c-2.047,10.1-4.682,20.085-7.055,30.12-4.547,19.225-17.5,28.652-36.344,31.585A234.979,234.979,0,0,1,146.34,685.6c-11.119-.723-22.172-2.615-33.212-4.267-2.808-.42-5.5-1.809-8.167-2.942-8.923-3.794-13.811-11-16.446-19.951-4.332-14.713-5.862-29.915-7.727-45.058-2.332-18.934,4.743-35.024,15.259-49.971,10.691-15.194,24.216-27.913,36.9-41.359,3.024-3.2,5.909-6.539,8.858-9.814Z"
				/></g
			></symbol
		></svg
	>

	<div class="zh-main">
		<section class="hero" id="atas" aria-labelledby="judul" data-s="0">
			<div class="hero-light" aria-hidden="true">
				<div class="light-base"></div>
				<div class="light-bounce"></div>
				<div class="light-fill"></div>
				<div class="light-halo"></div>
			</div>
			<svg class="zcrop" viewBox="0 0 240 277.351" aria-hidden="true"><use href="#zcup" /></svg>
			<div class="hero-copy">
				<h1 id="judul">
					<span class="vh">Zatiaras Juice: </span><span class="ln a"><span>Buahnya</span></span
					><span class="ln b"><span>Berasa</span></span>
				</h1>
				<p class="sub">
					Diblender saat Kakak pesan, jadi segarnya masih terasa. Manisnya Kakak yang atur
				</p>
				<div class="acts">
					<a class="btn btn-ink" id="hero-order" href="/menu"
						><span>Pesan Sekarang</span><span class="arr" aria-hidden="true"
							><ArrowIcon class="arr-svg" /></span
						></a
					><a class="btn btn-cream" href="/locations">Pilih Outlet</a>
				</div>
				<p class="tag"><b id="hero-tagline">{hero[0].n}</b></p>
			</div>
			<div class="stagebox">
				<div class="slot" data-slot data-tilt="-7" data-rx="0.05" data-fill="0.94">
					<img
						class="still"
						data-follow
						src="/home/img/cup-alpukat.webp"
						alt=""
						width="543"
						height="900"
					/>
				</div>
			</div>
			<div class="dots" role="group" aria-label="Pilih buah di hero">
				{#each hero as h, i (h.k)}<button
						type="button"
						aria-label={h.n}
						aria-current={i === 0 ? 'true' : 'false'}
					></button>{/each}
			</div>
			<svg class="flow back" viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true"
				><path d="M0,96 C210,20 430,150 720,84 C1000,20 1210,128 1440,44 L1440,141 L0,141Z" /></svg
			>
			<svg class="flow" viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true"
				><path d="M0,96 C210,20 430,150 720,84 C1000,20 1210,128 1440,44 L1440,141 L0,141Z" /></svg
			>
		</section>

		<!-- 1 · DIBLENDER SAAT DIPESAN -->
		<section class="proof" id="bukti" aria-labelledby="bukti-judul">
			<div
				class="slot"
				data-slot
				data-hide
				data-tilt="0"
				style="left:70%;top:6vh;width:12vh;height:24vh"
			></div>
			<div class="pin">
				<div class="proof-head wrap">
					<h2 id="bukti-judul" data-rise>Diblender saat<br />Kakak pesan</h2>
					<p data-rise style="--d:60ms">
						Buahnya disiapkan segar di meja bar, lalu baru diblender setelah Kakak memesan. Bukan
						dari stok jus jadi.
					</p>
				</div>
				<div class="track" data-rise>
					<img
						id="etalase"
						src="/home/img/bar-proses-edited.webp"
						width="3840"
						height="652"
						alt="Panorama meja bar Zatiaras dari etalase buah segar dan blender hingga jus dituangkan ke cup"
						loading="eager"
						decoding="async"
						fetchpriority="low"
					/>
				</div>
				<ol class="steps wrap" id="steps">
					<li class="on">
						<h3>Buah disiapkan</h3>
						<p>Potongan buah pilihan disiapkan segar di meja bar</p>
					</li>
					<li>
						<h3>Diblender saat dipesan</h3>
						<p>Bukan dari stok jus jadi. Manis dan es bisa diatur</p>
					</li>
					<li>
						<h3>Dituang ke cup</h3>
						<p>Ditutup segel, langsung diserahkan</p>
					</li>
				</ol>
			</div>
		</section>
		<!-- 2 · KENTALNYA BENERAN (khusus Jus Alpukat) -->
		<section class="thick" id="kental" aria-labelledby="kental-judul">
			<div class="thick-in wrap">
				<div class="thick-copy">
					<h2 id="kental-judul" data-rise>Kentalnya Beneran</h2>
					<p data-rise style="--d:100ms">
						Alpukat pilihan diblender kental dan creamy saat Kakak pesan. Menu yang paling sering
						dipesan di outlet Zatiaras
					</p>
					<div data-rise style="--d:180ms">
						<a class="btn btn-magenta" href="/menu/jus-alpukat"
							><span>Pesan Jus Alpukat</span><span class="arr" aria-hidden="true"
								><ArrowIcon class="arr-svg" /></span
							></a
						>
					</div>
				</div>
				<div class="thick-stage" aria-hidden="true">
					<div class="thick-disc"></div>
					<div class="slot" data-slot data-tilt="6" data-rx="0.05" data-fill="0.94"></div>
				</div>
			</div>
		</section>
		<!-- 3 · PALING SERING DIPESAN (urutan dari pemilik) -->
		<section class="pick" id="favorit" aria-labelledby="pilih-judul">
			<div class="pick-grid wrap">
				<div class="pick-list">
					<div class="pick-intro">
						<h2 id="pilih-judul" data-rise>Paling sering dipesan</h2>
						<p class="lede" data-rise style="--d:60ms">
							Kenali tiga favorit pelanggan sebelum memilih menu.
						</p>
					</div>
					<ol class="fruits" data-rise style="--d:120ms">
						{#each favs as f, i (f.k)}
							<li>
								<button
									class="fruit"
									type="button"
									data-f={f.k}
									aria-pressed={i === 0 ? 'true' : 'false'}
									><span class="dot" aria-hidden="true"></span>{F[f.k].n}</button
								>
							</li>
						{/each}
					</ol>
				</div>
				<div class="stage" aria-hidden="true">
					<div class="disc" id="disc"></div>
					<div class="slot" data-slot data-tilt="4" data-rx="0.07" data-fill="0.94">
						<img
							class="still"
							data-follow
							src="/home/img/cup-alpukat.webp"
							alt=""
							width="543"
							height="900"
						/>
					</div>
				</div>
				<div class="fact" id="fact" aria-live="polite" data-rise style="--d:180ms">
					<p class="claim swap" id="f-claim"></p>
					<p class="fact-note swap" id="f-note">{F.alpukat.t}</p>
					<div class="fact-acts">
						<a class="btn btn-magenta" href="/menu/jus-alpukat" id="f-cta"
							><span>Lihat detail menu</span><span class="arr" aria-hidden="true"
								><ArrowIcon class="arr-svg" /></span
							></a
						>
					</div>
				</div>
			</div>
		</section>
		<!-- MENU · pintu ke daftar lengkap -->
		<section class="teaser" id="menu" aria-labelledby="menu-judul">
			<div class="teaser-in wrap">
				<div class="teaser-copy">
					<p class="count" data-rise><span>{MENU.length}</span> menu</p>
					<h2 id="menu-judul" data-rise style="--d:60ms">Menu jus, mix, kocok, dan Baby</h2>
					<p data-rise style="--d:100ms">
						Pilih outlet dulu, harga mengikuti outlet. Manis dan es bisa diatur
					</p>
					<ul class="cats" data-rise style="--d:140ms">
						{#each CATEGORIES as c (c.slug)}<li>{c.name}</li>{/each}
					</ul>
					<div data-rise style="--d:180ms">
						<a class="btn btn-ink" href="/menu"
							><span>Lihat semua menu</span><span class="arr" aria-hidden="true"
								><ArrowIcon class="arr-svg" /></span
							></a
						>
					</div>
				</div>
				<div class="teaser-stage" aria-hidden="true">
					<div class="ring"></div>
					<div class="slot" data-slot data-tilt="-4" data-rx="0.03" data-fill="0.94"></div>
				</div>
			</div>
		</section>
		<!-- OUTLET -->
		<section class="out" id="outlet" aria-labelledby="outlet-judul">
			<div
				class="slot"
				data-slot
				data-hide
				data-tilt="0"
				style="left:50%;top:0;width:10vh;height:20vh"
			></div>
			<OutletFinder />
		</section>
		<!-- CARA PESAN -->
		<section class="order" id="pesan" aria-labelledby="pesan-judul">
			<div
				class="slot"
				data-slot
				data-hide
				data-tilt="0"
				style="left:50%;top:0;width:10vh;height:20vh"
			></div>
			<div class="order-pin">
				<div class="order-grid wrap">
					<div class="order-copy">
						<h2 id="pesan-judul" data-rise>Pesan dari HP, ambil di outlet</h2>
						<p class="lede" data-rise style="--d:60ms">
							Pilih dulu di web, bayar lewat QRIS, tinggal ambil saat pesanan siap
						</p>
						<ol class="how" id="how">
							<li class="on" data-step="1" data-rise>
								<button type="button" class="how-btn" aria-current="step">
									<span class="ic" aria-hidden="true"
										><svg
											viewBox="0 0 24 24"
											fill="none"
											stroke="#fff"
											stroke-width="2.2"
											stroke-linecap="round"
											stroke-linejoin="round"><path d="M4 7h16M4 12h10M4 17h7" /></svg
										></span
									>
									<span class="how-text">
										<strong>Pilih menu, atur manis dan esnya</strong>
										<span>Pilih outlet, ukuran, manis, es, dan jumlahnya</span>
									</span>
								</button>
							</li>
							<li data-step="2" data-rise style="--d:80ms">
								<button type="button" class="how-btn">
									<span class="ic" aria-hidden="true"
										><svg
											viewBox="0 0 24 24"
											fill="none"
											stroke="#fff"
											stroke-width="2.2"
											stroke-linecap="round"
											stroke-linejoin="round"
											><rect x="4" y="4" width="6.5" height="6.5" rx="1" /><rect
												x="13.5"
												y="4"
												width="6.5"
												height="6.5"
												rx="1"
											/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1" /><path
												d="M14 14h2.5v2.5M20 14v.01M14 20h.01M17 20h3v-3.5"
											/></svg
										></span
									>
									<span class="how-text">
										<strong>Bayar lewat QRIS</strong>
										<span>Bayar sesuai total yang tertera, sudah termasuk kode unik</span>
									</span>
								</button>
							</li>
							<li data-step="3" data-rise style="--d:160ms">
								<button type="button" class="how-btn">
									<span class="ic" aria-hidden="true"
										><svg
											viewBox="0 0 24 24"
											fill="none"
											stroke="#fff"
											stroke-width="2.2"
											stroke-linecap="round"
											stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg
										></span
									>
									<span class="how-text">
										<strong>Ambil di outlet</strong>
										<span
											>Kasir menerima pesanan, Kakak dapat nomor antrean, lalu jusnya dibuat</span
										>
									</span>
								</button>
							</li>
						</ol>
						<div class="order-foot" data-rise>
							<a class="btn btn-magenta" href="/menu"
								><span>Mulai pesan</span><span class="arr" aria-hidden="true"
									><ArrowIcon class="arr-svg" /></span
								></a
							>
						</div>
					</div>
					<div
						class="phone"
						id="phone"
						data-s="1"
						data-ui
						data-rise
						style="--d:120ms"
						role="img"
						aria-label="Simulasi layar pesan dari HP: pilih menu dan level manis/es, bayar lewat QRIS, lalu pantau nomor antrean ambil di outlet"
					>
						<div class="screen" aria-hidden="true">
							<div class="screen-stage">
								<!-- Layar 1: Pilih menu & kustomisasi (sesuai /menu/[slug] & ItemOptionsSheet) -->
								<div class="screen-pane" data-pane="1">
									<div class="bar"><b>Ambil di Juanda</b><span>Ganti</span></div>
									<div class="shot">
										<img
											src="/home/img/cup-alpukat.webp"
											alt=""
											width="543"
											height="900"
											loading="lazy"
										/>
									</div>
									<div class="bd">
										<h4>Jus Alpukat</h4>
										<div>
											<div class="lbl">Ukuran</div>
											<div class="chips">
												<span class="chip on">Reguler 16 oz</span><span class="chip"
													>Jumbo 22 oz</span
												>
											</div>
										</div>
										<div>
											<div class="lbl">Manisnya</div>
											<div class="chips">
												<span class="chip">Normal</span><span class="chip on">Kurang manis</span
												><span class="chip">Tanpa gula</span>
											</div>
										</div>
										<div>
											<div class="lbl">Es</div>
											<div class="chips">
												<span class="chip">Normal</span><span class="chip on">Sedikit es</span><span
													class="chip">Tanpa es</span
												>
											</div>
										</div>
									</div>
									<div class="pay">
										<span>Tambah ke keranjang</span><ArrowIcon class="pay-arr" />
									</div>
								</div>

								<!-- Layar 2: Bayar lewat QRIS (sesuai /order/[id] AWAITING_CASHIER) -->
								<div class="screen-pane" data-pane="2">
									<div class="order-head">
										<span class="order-out">Outlet Juanda</span>
										<strong>Satu langkah lagi</strong>
									</div>
									<ol class="order-prog">
										<li class="on"><i></i><span>Bayar</span></li>
										<li><i></i><span>Dibuat</span></li>
										<li><i></i><span>Siap diambil</span></li>
									</ol>
									<div class="qris-card">
										<span class="qris-lbl">Total bayar QRIS</span>
										<strong class="qris-amt">Sesuai keranjang</strong>
										<span class="qris-copy">Salin nominal</span>
										<div class="qris-box">
											<svg viewBox="0 0 21 21" class="qris-svg" shape-rendering="crispEdges">
												<path
													fill="#241A20"
													d="M0 0h7v7H0zm1 1v5h5V1zm1 1h3v3H2zm12-2h7v7h-7zm1 1v5h5V1zm1 1h3v3h-3zM0 14h7v7H0zm1 1v5h5v-5zm1 1h3v3H2zM9 0h2v2H9zm3 1h1v2h-1zM8 3h2v2H8zm3 1h2v1h-2zM8 6h1v2H8zm2 0h3v1h-3zm-9 3h2v2H1zm3 0h2v1H4zm3-1h2v3H7zm3 0h2v2h-2zm3 0h3v2h-3zm4 1h3v1h-3zm-16 3h1v2H1zm2-1h2v2H3zm3 1h2v1H6zm3-1h3v3H9zm4 0h2v2h-2zm3 1h2v2h-2zm3-1h2v3h-2zM9 14h2v2H9zm3 1h2v2h-2zm3-1h2v1h-2zm3 1h3v2h-3zM8 17h2v2H8zm3 1h2v3h-2zm3-1h3v2h-3zm4 1h2v2h-2zm-10 2h2v1H8zm6 0h3v1h-3z"
												/>
											</svg>
											<span class="qris-scan"></span>
										</div>
										<div class="qris-btn">Simpan gambar QRIS</div>
									</div>
								</div>

								<!-- Layar 3: Ambil di outlet (sesuai /order/[id] READY) -->
								<div class="screen-pane" data-pane="3">
									<div class="order-head">
										<span class="order-out">Outlet Juanda</span>
										<strong>Siap diambil sekarang</strong>
									</div>
									<ol class="order-prog">
										<li class="done"><i></i><span>Bayar</span></li>
										<li class="done"><i></i><span>Dibuat</span></li>
										<li class="on"><i></i><span>Siap diambil</span></li>
									</ol>
									<div class="ticket-card">
										<span class="ticket-lbl">Nomor antrean</span>
										<strong class="ticket-no">014</strong>
										<span class="ticket-msg">Ambil di kasir Juanda, sebut nomor ini.</span>
										<span class="ticket-loc">Jl. Ir. H. Juanda, Samarinda</span>
										<span class="ticket-refresh">Segarkan status</span>
									</div>
									<div class="ticket-drawer">
										<span>Lihat rincian pesanan (1 cup)</span>
										<span aria-hidden="true">▾</span>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>
		<!-- FAQ -->
		<section class="faq" id="tanya" aria-labelledby="faq-judul">
			<div class="faq-in wrap">
				<div class="faq-side">
					<h2 id="faq-judul">Yang sering ditanya</h2>
					<p>Jawaban singkat untuk yang paling sering ditanyakan di kasir</p>
				</div>
				<ol class="qa">
					{#each FAQ as item, i (item.q)}
						<li>
							<button type="button" aria-expanded="false" aria-controls={`qa${i}`}
								><span>{item.q}?</span><span class="pm" aria-hidden="true"></span></button
							>
							<div class="ans" id={`qa${i}`}><div><p>{item.a}</p></div></div>
						</li>
					{/each}
				</ol>
			</div>
		</section>
		<!-- INSTAGRAM -->
		<section class="soc" id="sosial" aria-labelledby="sosial-judul">
			<div
				class="slot"
				data-slot
				data-hide
				data-tilt="0"
				style="left:50%;top:0;width:10vh;height:20vh"
			></div>
			<div class="soc-in wrap">
				<div class="soc-copy">
					<h2 id="sosial-judul" data-rise>Lihat jusnya dibuat</h2>
					<p data-rise style="--d:100ms">
						Intip buahnya dipotong, diblender, dan dituang. Menu baru dan kabar outlet juga ada di
						sana
					</p>
					<div data-rise style="--d:140ms">
						<a
							class="btn btn-magenta"
							href="https://instagram.com/zatiaras_juice"
							target="_blank"
							rel="noopener"
							><span>Ikuti @zatiaras_juice</span><span class="arr" aria-hidden="true"
								><ArrowIcon class="arr-svg" /></span
							></a
						>
					</div>
				</div>
				<ul class="reels" role="list">
					<li data-rise style="--d:80ms">
						<a
							class="reel r1"
							href="https://instagram.com/zatiaras_juice/reels/"
							target="_blank"
							rel="noopener"
							aria-label="Tonton Reels: Dari etalase ke blender"
						>
							<img
								src="/home/img/etalase-foto.jpg"
								alt=""
								loading="lazy"
								width="540"
								height="960"
							/><span class="play" aria-hidden="true"></span><span class="cap"
								>Dari etalase ke blender</span
							></a
						>
					</li>
					<li data-rise style="--d:160ms">
						<a
							class="reel r2"
							href="https://instagram.com/zatiaras_juice/reels/"
							target="_blank"
							rel="noopener"
							aria-label="Tonton Reels: Potongan alpukat, diblender saat dipesan"
						>
							<img
								src="/home/img/frozen.webp"
								alt=""
								loading="lazy"
								width="540"
								height="960"
							/><span class="play" aria-hidden="true"></span><span class="cap"
								>Potongan alpukat, diblender saat dipesan</span
							></a
						>
					</li>
					<li data-rise style="--d:240ms">
						<a
							class="reel r3"
							href="https://instagram.com/zatiaras_juice/reels/"
							target="_blank"
							rel="noopener"
							aria-label="Tonton Reels: Kentalnya beneran"
						>
							<img
								class="cupimg"
								src="/home/img/cup-alpukat.webp"
								alt=""
								loading="lazy"
								width="543"
								height="900"
							/><span class="play" aria-hidden="true"></span><span class="cap"
								>Kentalnya beneran</span
							></a
						>
					</li>
				</ul>
			</div>
		</section>
	</div>
</div>
