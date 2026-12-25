import { defineConfig } from 'vite';
import { site } from './build/plugin';
export default defineConfig(({ command, mode }) => { const review = command === 'serve' || mode === 'review'; return { base: './', plugins: [site(review)], define: { __REVIEW__: review }, build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 }, server: { port: 5190 } }; });
