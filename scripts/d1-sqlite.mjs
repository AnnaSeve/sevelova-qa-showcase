// Node's built-in SQLite, wrapped in the subset of the Cloudflare D1 API the Worker uses.
// Shared by the local server (scripts/serve.mjs) and the in-process test harness.
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

/** Opens a database (a file path or ':memory:') and applies every migration in drizzle/. */
export function openDatabase(location) {
  const database = new DatabaseSync(location);
  const migrations = new URL('../drizzle/', import.meta.url);
  for (const filename of readdirSync(migrations).filter((name) => name.endsWith('.sql')).sort()) {
    database.exec(readFileSync(new URL(filename, migrations), 'utf8'));
  }
  return database;
}

export function asD1(database) {
  const runResult = (statement, values) => ({ meta: { changes: Number(statement.run(...values).changes) } });
  return {
    prepare(sql) {
      const statement = database.prepare(sql);
      return {
        bind: (...values) => ({
          first: async () => statement.get(...values) ?? null,
          all: async () => ({ results: statement.all(...values) }),
          run: async () => runResult(statement, values)
        }),
        first: async () => statement.get() ?? null,
        all: async () => ({ results: statement.all() }),
        run: async () => runResult(statement, [])
      };
    }
  };
}
