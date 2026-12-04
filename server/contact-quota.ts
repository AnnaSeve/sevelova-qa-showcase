export type QuotaDatabase = {
  prepare(sql: string): {
    bind(...values: (string | number)[]): { run(): Promise<{ meta: { changes: number } }> };
  };
};

export async function reserveContactSlot(db: QuotaDatabase, clientAddress: string | null) {
  const windowStart = Math.floor(Date.now() / 3_600_000);
  // A low per-sender limit and a roomier site-wide cap, so a few senders can't lock everyone else out.
  // When the cap is reached, the form still offers an email draft.
  const globalLimit = 30;
  const clientLimit = clientAddress ? 3 : globalLimit;
  // Include the window in the digest so the key is only useful for this quota window.
  const keyBytes = new TextEncoder().encode(`${windowStart}:${clientAddress ?? ''}`);
  const hash = await crypto.subtle.digest('SHA-256', keyBytes);
  const clientKey = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');

  await db.prepare('DELETE FROM portfolio_contact_quota WHERE window_start < ?').bind(windowStart).run();
  const result = await db.prepare(`
    INSERT INTO portfolio_contact_quota (window_start, client_key, attempts)
    SELECT ?, ?, 1
    WHERE (SELECT COALESCE(SUM(attempts), 0) FROM portfolio_contact_quota WHERE window_start = ?) < ?
    ON CONFLICT(window_start, client_key) DO UPDATE SET attempts = attempts + 1
    WHERE attempts < ?
  `).bind(windowStart, clientKey, windowStart, globalLimit, clientLimit).run();
  if (!result.meta.changes) return null;

  return async () => {
    await db.prepare(`
      UPDATE portfolio_contact_quota SET attempts = attempts - 1
      WHERE window_start = ? AND client_key = ? AND attempts > 0
    `).bind(windowStart, clientKey).run();
  };
}
