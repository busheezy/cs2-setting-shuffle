import { execFile } from 'node:child_process';
import { readFile, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

async function steamRoot() {
	try {
		const { stdout } = await promisify(execFile)('reg.exe', [
			'query',
			'HKCU\\Software\\Valve\\Steam',
			'/v',
			'SteamPath'
		]);
		const path = /SteamPath\s+REG_SZ\s+(.+)/i.exec(stdout)?.[1]?.trim();
		if (path) {
			return path;
		}
	} catch {
		return join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Steam');
	}
	return join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Steam');
}

async function libraryPaths(root: string) {
	try {
		const content = await readFile(join(root, 'steamapps', 'libraryfolders.vdf'), 'utf8');
		const matches = content.matchAll(/"path"\s+"([^"]+)"/g);
		const paths = Array.from(matches, (match) => (match[1] ?? '').replaceAll('\\\\', '\\'));
		return [...new Set([root, ...paths])];
	} catch {
		return [root];
	}
}

async function installedCfgDirectory(library: string) {
	try {
		const manifest = await readFile(join(library, 'steamapps', 'appmanifest_730.acf'), 'utf8');
		const directory = /"installdir"\s+"([^"\\/]+)"/.exec(manifest)?.[1];
		if (!directory || directory === '..' || directory === '.') {
			return null;
		}
		return await realpath(join(library, 'steamapps', 'common', directory, 'game', 'csgo', 'cfg'));
	} catch {
		return null;
	}
}

export async function findCs2CfgDirectories() {
	if (process.platform !== 'win32') {
		return [];
	}
	const root = await steamRoot();
	const libraries = await libraryPaths(root);
	const directories = await Promise.all(libraries.map(installedCfgDirectory));
	return directories.filter((directory) => directory !== null);
}
