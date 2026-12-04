import { randomInt, randomUUID } from 'node:crypto';
import { mkdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { env } from '$env/dynamic/private';
import { rollDuration, type SensitivityRoll, type Shuffle } from '$lib/shuffles/sensitivity';

import { drawWheelPockets } from '$lib/shuffles/wheel-pockets';
import { findCs2CfgDirectories } from './cs2-installation';

export const configName = 'setting-shuffle.cfg';
let current: Shuffle | null = null;

export function getShuffle() {
	return current;
}

export function confirmApply() {
	if (current?.status !== 'ready' || current.confirmedAt !== undefined) {
		return;
	}
	current = { ...current, confirmedAt: Date.now() };
}

export function getRange() {
	const min = readBound(getSetting('SHUFFLE_MIN') ?? '0.5');
	const max = readBound(getSetting('SHUFFLE_MAX') ?? '5');
	if (min >= max) {
		throw new Error('SHUFFLE_MIN must be below SHUFFLE_MAX.');
	}
	const rawDpi = getSetting('SHUFFLE_DPI') ?? '800';
	const dpi = Number(rawDpi);
	if (!/^\d+$/.test(rawDpi) || !Number.isSafeInteger(dpi) || dpi < 1) {
		throw new Error('SHUFFLE_DPI must be a positive whole number.');
	}
	return { min: min / 100, max: max / 100, dpi };
}

function getSetting(name: string) {
	return env[name];
}

function readBound(raw: string) {
	if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
		throw new Error('Sensitivity bounds must be decimal numbers with up to two decimal places.');
	}
	const value = Math.round(Number(raw) * 100);
	if (value < 1 || value > 10000) {
		throw new Error('Sensitivity bounds must be between 0.01 and 100.');
	}
	return value;
}

export function getConfig(roll: SensitivityRoll) {
	const value = String(Math.abs(roll.value));
	const inverted = String(roll.value < 0);
	let sound = String.raw`sounds\buttons\button9`;
	if (roll.value < 0) {
		sound = String.raw`sounds\buttons\button8`;
	}
	return `sensitivity ${value}\nmouse_inverty ${inverted}\necho "Sensitivity set to: ${value}"\nplay ${sound}\n`;
}

export function startShuffle(execute?: () => Promise<void>) {
	if (current?.status === 'rolling') {
		return null;
	}
	const { min, max, dpi } = getRange();
	const id = randomUUID();
	const pockets = drawWheelPockets(min, max, id);
	const winningPocket = randomInt(pockets.length);
	const value = pockets[winningPocket];
	if (value === undefined) {
		throw new Error('The winning pocket has no sensitivity value.');
	}
	const roll: SensitivityRoll = {
		kind: 'sensitivity',
		id,
		min,
		max,
		dpi,
		value,
		winningPocket,
		startedAt: Date.now()
	};
	current = { roll, status: 'rolling' };
	void finishShuffle(roll, execute);
	return current;
}

async function finishShuffle(roll: SensitivityRoll, execute?: () => Promise<void>) {
	await setTimeout(rollDuration);
	try {
		await saveConfig(roll, execute !== undefined);
	} catch (error) {
		console.error('Could not save the shuffle config.', error);
		current = { roll, status: 'failed', completedAt: Date.now() };
		return;
	}
	let executionError: string | undefined;
	let sentAt: number | undefined;
	if (execute) {
		try {
			await execute();
			sentAt = Date.now();
		} catch (error) {
			console.error('Could not execute the shuffle config.', error);
			executionError =
				'Config saved, but Pico execution failed or was skipped. Check the server log.';
			if (error instanceof Error) {
				executionError = `Config saved. ${error.message}`;
			}
		}
	}
	current = { roll, status: 'ready', completedAt: Date.now(), sentAt, executionError };
}

async function saveConfig(roll: SensitivityRoll, automatic: boolean) {
	const workspace = await realpath(process.cwd());
	const output = resolve(workspace, getSetting('SHUFFLE_OUTPUT') ?? `output/${configName}`);
	const directory = dirname(output);
	if (relative(output, resolve(directory, configName))) {
		throw new Error(`SHUFFLE_OUTPUT must end in ${configName}.`);
	}

	const canonicalDirectory = await outputDirectory(workspace, directory, automatic);
	const destination = resolve(canonicalDirectory, configName);
	const temporary = resolve(canonicalDirectory, `.${roll.id}.tmp`);
	try {
		await writeFile(temporary, getConfig(roll), { flag: 'wx' });
		await rename(temporary, destination);
	} finally {
		await rm(temporary, { force: true });
	}
}

async function outputDirectory(workspace: string, directory: string, automatic: boolean) {
	const installedDirectories = await findCs2CfgDirectories();
	const canonicalDirectory = await realpath(directory).catch(() => directory);
	const installed = installedDirectories.some((path) => !relative(path, canonicalDirectory));
	if (installed) {
		return canonicalDirectory;
	}
	if (automatic) {
		throw new Error('CS2 output is not configured. Run start.bat to set up this computer.');
	}
	return prepareLocalDirectory(workspace, directory);
}

async function prepareLocalDirectory(workspace: string, directory: string) {
	assertLocalPath(workspace, directory);

	let parent = directory;
	while (parent !== workspace) {
		try {
			assertLocalPath(workspace, await realpath(parent));
			break;
		} catch (error) {
			if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') {
				throw error;
			}
			parent = dirname(parent);
		}
	}

	await mkdir(directory, { recursive: true });
	const canonicalDirectory = await realpath(directory);
	assertLocalPath(workspace, canonicalDirectory);
	return canonicalDirectory;
}

function assertLocalPath(workspace: string, directory: string) {
	const localPath = relative(workspace, directory);
	const parts = localPath.toLowerCase().split(sep);
	if (isAbsolute(localPath) || parts.includes('..') || parts[0] !== 'output') {
		throw new Error(
			'SHUFFLE_OUTPUT must point inside the project output directory or to the approved CS2 config.'
		);
	}
}
