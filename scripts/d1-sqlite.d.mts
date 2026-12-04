import type { DatabaseSync } from 'node:sqlite';

type Statement = {
  first(): Promise<unknown>;
  all(): Promise<{ results: unknown[] }>;
  run(): Promise<{ meta: { changes: number } }>;
};

export function openDatabase(location: string): DatabaseSync;
export function asD1(database: DatabaseSync): {
  prepare(sql: string): Statement & { bind(...values: (string | number)[]): Statement };
};
