import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
//import mkcert from 'vite-plugin-mkcert';
import pkg from './src/lib/pkg';

// https://astro.build/config
export default defineConfig({
	site: pkg.homepage,
	output: 'static',
	//outDir: './dist',
	publicDir: './static', // .public
	redirects: {
		'/beers': '/taps',
	},
	experimental: {
		incrementalBuild: true,
	},
	build: {
		concurrency: 2,
		// Small site CSS (~6–20 KiB): inline to drop render-blocking /_astro/*.css
		// and shorten the HTML → CSS → font critical chain.
		inlineStylesheets: 'always',
	},
	integrations: [
		sitemap({
			filter: (page) => page !== 'https://ohmybeer.ru/untappd/' && !page.includes('/tv'),
		}),
	],
	vite: {
		//plugins: [mkcert()],
	},
});
