import { error, json } from '@sveltejs/kit';
import { confirmApply, getRange, getShuffle, startShuffle } from '$lib/server/shuffle';
import type { RequestHandler } from './$types';

const headers = { 'cache-control': 'no-store' };

export const GET: RequestHandler = () => {
	try {
		return json({ range: getRange(), shuffle: getShuffle() }, { headers });
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Invalid shuffle configuration.';
		return json({ message }, { status: 500, headers });
	}
};

export const POST: RequestHandler = ({ request }) => {
	if (request.headers.get('x-setting-shuffle') !== 'local') error(403, 'Missing shuffle header.');
	try {
		const shuffle = startShuffle();
		if (!shuffle)
			return json({ message: 'A shuffle is already in progress.' }, { status: 409, headers });
		return json(shuffle, { status: 202, headers });
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Could not start the shuffle.';
		return json({ message }, { status: 500, headers });
	}
};

export const PUT: RequestHandler = ({ request }) => {
	if (request.headers.get('x-setting-shuffle') !== 'local') error(403, 'Missing shuffle header.');
	confirmApply();
	return new Response(null, { status: 204, headers });
};
