import { error, type Handle } from '@sveltejs/kit';

export const handle: Handle = ({ event, resolve }) => {
	const host = event.request.headers.get('host');
	if (!host || !/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host)) {
		error(403, 'Settings Shuffle only accepts localhost requests.');
	}
	return resolve(event);
};
