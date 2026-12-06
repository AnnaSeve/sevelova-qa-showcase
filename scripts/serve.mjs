import { createServer } from 'node:http';
import worker from '../dist/server/index.js';
import { asD1, openDatabase } from './d1-sqlite.mjs';

const port = Number(process.env.PORT ?? 4173);
const origin = `http://127.0.0.1:${port}`;
const DB = asD1(openDatabase(process.env.TRAILHEAD_DB ?? 'trailhead.sqlite'));

// Mirror the deployed maintenance trigger when running against a local SQLite file.
const cleanup = setInterval(() => {
  worker.scheduled({}, { DB }).catch(console.error);
}, 60 * 60 * 1000);
cleanup.unref();

createServer(async (request, response) => {
  try {
    const method = request.method;
    const hasBody = method !== 'GET' && method !== 'HEAD';
    const result = await worker.fetch(new Request(new URL(request.url, origin), {
      method,
      headers: request.headers,
      ...(hasBody ? { body: request, duplex: 'half' } : {})
    }), {
      DB,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      PORTFOLIO_FROM_EMAIL: process.env.PORTFOLIO_FROM_EMAIL,
      ...(process.env.PORTFOLIO_EMAIL_TEST === '1' ? {
        sendPortfolioTestEmail: (mail) => ({ ok: mail.to[0] === 'sevelova.an@gmail.com' &&
          mail.text.includes(mail.reply_to) && (mail.text.includes('- ') || mail.text.includes('No skills selected.')) })
      } : {})
    });
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(result.body ? Buffer.from(await result.arrayBuffer()) : undefined);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`Trailhead is available at ${origin}`));
