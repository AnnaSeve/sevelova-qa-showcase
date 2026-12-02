import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../dist/server/index.js';

const port = Number(process.env.PORT ?? 4173);
const origin = `http://127.0.0.1:${port}`;
const database = new DatabaseSync(process.env.TRAILHEAD_DB ?? 'trailhead.sqlite');
const migrations = new URL('../drizzle/', import.meta.url);
for (const filename of readdirSync(migrations).filter((name) => name.endsWith('.sql')).sort()) {
  database.exec(readFileSync(new URL(filename, migrations), 'utf8'));
}

// Adapt Node's SQLite statements to the subset of the D1 interface used by the Worker.
const DB = {
  prepare(sql) {
    const statement = database.prepare(sql);
    return {
      bind: (...values) => ({
        first: () => statement.get(...values) ?? null,
        all: () => ({ results: statement.all(...values) }),
        run: () => ({ meta: statement.run(...values) })
      }),
      all: () => ({ results: statement.all() })
    };
  }
};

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
          mail.text.includes(mail.reply_to) && (mail.text.includes('- ') || mail.text.includes('No competencies selected.')) })
      } : {})
    });
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(result.body ? Buffer.from(await result.arrayBuffer()) : undefined);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`Trailhead is available at ${origin}`));
