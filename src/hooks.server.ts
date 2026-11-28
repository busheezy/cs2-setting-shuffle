import { building } from '$app/environment';
import { env } from '$env/dynamic/private';
import { startHotkeys } from '$lib/server/hotkeys';
import { error, type Handle } from '@sveltejs/kit';

export async function init() {
	if (building || process.platform !== 'win32') {
		return;
	}

	const settings: Record<string, string | undefined> = env;
	const shortcut = settings.SHUFFLE_HOTKEY?.trim();
	if (!shortcut) {
		return;
	}

	try {
		await startHotkeys(shortcut);
	} catch (error) {
		console.error('Could not enable shuffle hotkeys.', error);
	}
}

export const handle: Handle = ({ event, resolve }) => {
	const host = event.request.headers.get('host');
	if (!host || !/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host)) {
		error(403, 'Settings Shuffle only accepts localhost requests.');
	}
	return resolve(event);
};
