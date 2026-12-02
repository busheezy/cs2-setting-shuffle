import { promisify } from 'node:util';
import { env } from '$env/dynamic/private';
import { SerialPort } from 'serialport';
import { findPicoPath } from './pico-device';

async function isGameFocused() {
	if (process.platform !== 'win32') {
		return false;
	}
	const { default: koffi } = await import('koffi');
	const user32 = koffi.load('user32.dll');
	const foreground = user32.func('void * __stdcall GetForegroundWindow()');
	const getTitle = user32.func('int __stdcall GetWindowTextW(void *, void *, int)');
	const title = Buffer.alloc(1024);
	const length = getTitle(foreground(), title, 512) as number;
	return title.toString('utf16le', 0, length * 2) === 'Counter-Strike 2';
}

export async function pressPicoKey(key: string, isCurrentRound: () => boolean) {
	if (!/^F(?:[1-9]|1[0-9]|2[0-4])$/.test(key)) {
		throw new Error('Pico execution requires an F1 through F24 execute key.');
	}
	const path = await findPicoPath(env);
	const port = new SerialPort({ path, baudRate: 115200, autoOpen: false });
	port.on('error', (error: Error) => {
		console.error('Pico serial error.', error);
	});
	try {
		await promisify(port.open.bind(port))();
		const focused = await isGameFocused();
		if (!focused || !isCurrentRound()) {
			throw new Error(
				'Pico execution skipped: CS2 is unfocused or round data is no longer current.'
			);
		}
		await new Promise<void>((resolve, reject) => {
			port.write(`${key.toLowerCase()}\n`, (error) => {
				if (error) {
					reject(error);
					return;
				}
				resolve();
			});
		});
		await promisify(port.drain.bind(port))();
	} finally {
		if (port.isOpen) {
			await promisify(port.close.bind(port))();
		}
	}
}
