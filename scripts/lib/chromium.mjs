import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const WINDOWS_FALLBACKS = [
	'C:/Program Files/Google/Chrome/Application/chrome.exe',
	'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
	process.env.LOCALAPPDATA
		? `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`
		: null
].filter(Boolean);

/**
 * Resolve a Chromium executable path without machine-specific user paths:
 * 1. Explicit environment variable (CHROME_PATH, CHROMIUM_PATH, or PLAYWRIGHT_CHROMIUM_EXECUTABLE)
 * 2. Playwright's bundled Chromium executable if installed
 * 3. Standard Windows Chrome install paths on win32
 * Returns undefined so callers fall back to Playwright's default resolution.
 */
export function resolveChromiumExecutable() {
	const fromEnv =
		process.env.CHROME_PATH?.trim() ||
		process.env.CHROMIUM_PATH?.trim() ||
		process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?.trim();
	if (fromEnv) return fromEnv;

	try {
		const bundled = chromium.executablePath();
		if (bundled && existsSync(bundled)) return bundled;
	} catch {
		/* Playwright browser binary may not be installed in this environment */
	}

	if (process.platform === 'win32') {
		for (const candidate of WINDOWS_FALLBACKS) {
			if (existsSync(candidate)) return candidate;
		}
	}
	return undefined;
}
