import type { EventEmitter } from 'node:events';
import { env } from '$env/dynamic/private';
import { confirmApply, startShuffle } from './shuffle';

const modifierFlags = new Map([
	['alt', 1],
	['control', 2],
	['shift', 4]
]);
const hotkeyMessage = 0x0312;
const hotkeyId = 1;
const reloadHotkeys = 'settings-shuffle:reload-hotkeys';
const lifecycle: Pick<EventEmitter, 'emit' | 'off' | 'once'> = process;

export function getExecuteKey() {
	const settings: Record<string, string | undefined> = env;
	const key = (settings.SHUFFLE_EXECUTE_KEY ?? 'F14').trim().toUpperCase();
	if (!/^(?:[A-Z0-9]|F(?:[1-9]|1[0-9]|2[0-4]))$/.test(key)) {
		throw new Error('SHUFFLE_EXECUTE_KEY must be a letter, digit, or F1 through F24.');
	}
	return key;
}

function virtualKeyCode(key: string) {
	if (key.length > 1) {
		return 0x6f + Number(key.slice(1));
	}
	return key.charCodeAt(0);
}

function readShortcut(shortcut: string, executeKey: string) {
	const parts = shortcut.split('+').map((part) => part.trim().toLowerCase());
	const key = parts.pop()?.toUpperCase() ?? '';
	if (!/^(?:[A-Z0-9]|F[1-9]|F1[013-9]|F2[0-4])$/.test(key)) {
		throw new Error('Use a letter, digit, or F1 through F24 except F12.');
	}
	if (key === executeKey) {
		throw new Error('SHUFFLE_HOTKEY and SHUFFLE_EXECUTE_KEY must use different keys.');
	}

	let flags = 0x4000;
	for (const modifier of parts) {
		const flag = modifierFlags.get(modifier);
		if (flag === undefined) {
			throw new Error('Use Alt, Control, or Shift as modifiers.');
		}
		flags |= flag;
	}

	const virtualKey = virtualKeyCode(key);
	return { flags, virtualKey };
}

function triggerShuffle() {
	try {
		startShuffle();
	} catch (error) {
		console.error('Could not start the shuffle.', error);
	}
}

export async function startHotkeys(shortcut: string) {
	const executeKey = getExecuteKey();
	const { flags, virtualKey } = readShortcut(shortcut, executeKey);
	const applyKey = virtualKeyCode(executeKey);
	const { default: koffi } = await import('koffi');
	const user32 = koffi.load('user32.dll');
	const kernel32 = koffi.load('kernel32.dll');
	const messageType = koffi.struct({
		window: 'void *',
		id: 'uint32_t',
		wParam: 'uintptr_t',
		lParam: 'intptr_t',
		time: 'uint32_t',
		x: 'int32_t',
		y: 'int32_t',
		private: 'uint32_t'
	});
	const registerHotKey = user32.func('int __stdcall RegisterHotKey(void *, int, uint, uint)');
	const unregisterHotKey = user32.func('int __stdcall UnregisterHotKey(void *, int)');
	const peekMessage = user32.func('__stdcall', 'PeekMessageW', 'int', [
		koffi.pointer(messageType),
		'void *',
		'uint',
		'uint',
		'uint'
	]);
	const getAsyncKeyState = user32.func('int16_t __stdcall GetAsyncKeyState(int)');
	const getLastError = kernel32.func('uint32_t __stdcall GetLastError()');
	const message = Buffer.alloc(messageType.size);
	lifecycle.emit(reloadHotkeys);
	if (!registerHotKey(null, hotkeyId, flags, virtualKey)) {
		const code = getLastError() as number;
		throw new Error(`Could not register ${shortcut} (Windows error ${String(code)}).`);
	}

	let applyWasDown = (getAsyncKeyState(applyKey) as number) < 0;
	const timer = setInterval(() => {
		if (peekMessage(message, null, hotkeyMessage, hotkeyMessage, 1)) {
			triggerShuffle();
		}

		const applyIsDown = (getAsyncKeyState(applyKey) as number) < 0;
		if (applyIsDown && !applyWasDown) {
			confirmApply();
		}
		applyWasDown = applyIsDown;
	}, 15);
	timer.unref();

	function stop() {
		clearInterval(timer);
		unregisterHotKey(null, hotkeyId);
		lifecycle.off(reloadHotkeys, stop);
		lifecycle.off('sveltekit:shutdown', stop);
		lifecycle.off('exit', stop);
	}

	lifecycle.once(reloadHotkeys, stop);
	lifecycle.once('sveltekit:shutdown', stop);
	lifecycle.once('exit', stop);
	console.log(`Registered global shuffle hotkey: ${shortcut}`);
}
