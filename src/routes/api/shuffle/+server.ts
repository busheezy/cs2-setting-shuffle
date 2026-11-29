import { error, json } from '@sveltejs/kit';
import { getExecuteKey } from '$lib/server/hotkeys';
import { getRange, getShuffle, startShuffle } from '$lib/server/shuffle';
import type { RequestHandler } from './$types';

const headers = { 'cache-control': 'no-store' };

export const GET: RequestHandler = () => {
	try {
		return json(
			{ range: getRange(), shuffle: getShuffle(), executeKey: getExecuteKey() },
			{ headers }
		);
	} catch (error) {
		let message = 'Invalid shuffle configuration.';
		if (error instanceof Error) {
			message = error.message;
		}
		return json({ message }, { status: 500, headers });
	}
};

export const POST: RequestHandler = ({ request }) => {
	if (request.headers.get('x-setting-shuffle') !== 'local') {
		error(403, 'Missing shuffle header.');
	}
	try {
		const shuffle = startShuffle();
		if (!shuffle) {
			return json({ message: 'A shuffle is already in progress.' }, { status: 409, headers });
		}
		return json(shuffle, { status: 202, headers });
	} catch (error) {
		let message = 'Could not start the shuffle.';
		if (error instanceof Error) {
			message = error.message;
		}
		return json({ message }, { status: 500, headers });
	}
};
