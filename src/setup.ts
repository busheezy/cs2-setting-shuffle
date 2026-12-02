import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { parseEnv } from 'node:util';
import { findCs2CfgDirectories } from './lib/server/cs2-installation.ts';
import { findPicoPath } from './lib/server/pico-device.ts';

async function readSettings() {
	try {
		return await readFile('.env', 'utf8');
	} catch (error) {
		if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') {
			throw error;
		}
		return readFile('.env.example', 'utf8');
	}
}

function updateSetting(contents: string, name: string, value: string) {
	const pattern = new RegExp(`^${name}=.*$`, 'm');
	const line = `${name}="${value}"`;
	if (pattern.test(contents)) {
		return contents.replace(pattern, () => line);
	}
	return `${contents.trimEnd()}\n${line}\n`;
}

function serverPort(settings: Record<string, string | undefined>) {
	const port = process.env.PORT || settings.PORT || '5173';
	if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
		throw new Error('PORT must be between 1 and 65535.');
	}
	return port;
}

async function configureGame(contents: string) {
	const settings = parseEnv(contents);
	const directories = await findCs2CfgDirectories();
	const existing = dirname(settings.SHUFFLE_OUTPUT ?? '');
	const directory = directories.find((path) => !relative(path, existing)) ?? directories[0];
	if (!directory) {
		throw new Error('CS2 was not found. Install it through Steam, then run start.bat again.');
	}
	const token = settings.GSI_TOKEN?.trim() || randomBytes(32).toString('hex');
	if (!/^[a-zA-Z0-9_-]+$/.test(token)) {
		throw new Error('GSI_TOKEN must contain only letters, numbers, underscores, or hyphens.');
	}
	const port = serverPort(settings);
	const template = await readFile('gamestate_integration_setting_shuffle.cfg', 'utf8');
	const config = template
		.replace('replace-with-your-GSI_TOKEN', token)
		.replace('127.0.0.1:5173', `127.0.0.1:${port}`);
	const destination = join(directory, 'gamestate_integration_setting_shuffle.cfg');
	const previous = await readFile(destination, 'utf8').catch(() => '');
	if (previous !== config) {
		await writeFile(destination, config);
		console.log('Game state integration installed. Restart CS2 to load it.');
	}
	const withToken = updateSetting(contents, 'GSI_TOKEN', token);
	const configured = updateSetting(
		withToken,
		'SHUFFLE_OUTPUT',
		join(directory, 'setting-shuffle.cfg')
	);
	await writeFile('.env', configured);
	console.log(`CS2 found: ${directory}`);
	return parseEnv(configured);
}

async function showPico(settings: Record<string, string | undefined>) {
	try {
		const path = await findPicoPath(settings);
		console.log(`Pico detected: ${path}. No COM configuration needed.`);
	} catch (error) {
		console.log(String(error));
		console.log('You can connect the Pico later. It is detected again on every round.');
	}
}

try {
	const contents = await readSettings();
	const settings = await configureGame(contents);
	await showPico(settings);
	const key = settings.SHUFFLE_EXECUTE_KEY || 'F13';
	console.log(`One-time CS2 console command: bind "${key}" "exec setting-shuffle.cfg"`);
	console.log('Keep CS2 focused and close other apps using the Pico.');
} catch (error) {
	console.error('Setup failed:', error);
	process.exitCode = 1;
}
