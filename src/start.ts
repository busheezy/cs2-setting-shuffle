process.env.HOST = '127.0.0.1';
process.env.PORT ??= '5173';
await import(new URL('../build/index.js', import.meta.url).href);
