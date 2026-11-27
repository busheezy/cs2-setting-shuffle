import { error } from '@sveltejs/kit';
import { configName, getConfig, getShuffle } from '$lib/server/shuffle';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
	const shuffle = getShuffle();
	if (shuffle?.status !== 'ready' || shuffle.roll.id !== url.searchParams.get('id')) {
		error(404, 'This config is unavailable.');
	}
	return new Response(getConfig(shuffle.roll), {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'content-disposition': `attachment; filename="${configName}"`,
			'cache-control': 'no-store'
		}
	});
};
