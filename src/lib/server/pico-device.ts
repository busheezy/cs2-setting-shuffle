import { SerialPort } from 'serialport';
import { z } from 'zod';

const portsSchema = z.array(
	z.object({
		path: z.string(),
		serialNumber: z.string().optional(),
		vendorId: z.string().optional(),
		productId: z.string().optional(),
		pnpId: z.string().optional()
	})
);

type Port = z.infer<typeof portsSchema>[number];
const picoUsbIds = new Set(['2e8a:101f', '239a:80f4']);

function matchesPico(port: Port, settings: Record<string, string | undefined>) {
	const vendor = (settings.SERIAL_VENDOR_ID || '2E8A').toLowerCase();
	const product = (settings.SERIAL_PRODUCT_ID || '101F').toLowerCase();
	const configuredId = `${vendor}:${product}`;
	const deviceId = `${port.vendorId ?? ''}:${port.productId ?? ''}`.toLowerCase();
	if (configuredId === '2e8a:101f') {
		return picoUsbIds.has(deviceId);
	}
	return deviceId === configuredId;
}

function matchesDataPort(port: Port, serialNumber: string | undefined) {
	if (serialNumber) {
		return port.serialNumber === serialNumber;
	}
	return /&MI_02\\/i.test(port.pnpId ?? '');
}

export async function findPicoPath(settings: Record<string, string | undefined>) {
	const configuredPath = settings.PICO_PORT?.trim();
	if (configuredPath) {
		return configuredPath;
	}
	const availablePorts: unknown = await SerialPort.list();
	const ports = portsSchema.parse(availablePorts);
	const serialNumber = settings.SERIAL_OF_PICO?.trim();
	const matches = ports.filter(
		(port) => matchesPico(port, settings) && matchesDataPort(port, serialNumber)
	);
	if (matches.length > 1) {
		throw new Error('More than one Pico is connected. Unplug the extra Picos and try again.');
	}
	const match = matches[0];
	if (!match) {
		throw new Error(
			'Pico not found. Connect a Pico with the Pico Troll firmware using a USB data cable.'
		);
	}
	return match.path;
}
