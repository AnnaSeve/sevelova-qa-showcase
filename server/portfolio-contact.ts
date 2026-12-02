type PortfolioMail = {
  from?: string;
  to: string[];
  reply_to: string;
  subject: string;
  text: string;
};

type PortfolioContactEnv = {
  RESEND_API_KEY?: string;
  PORTFOLIO_FROM_EMAIL?: string;
  DB: {
    prepare(sql: string): {
      bind(window: number): { run(): Promise<{ meta: { changes: number } }> };
    };
  };
  sendPortfolioTestEmail?: (mail: PortfolioMail) => { ok: boolean } | Promise<{ ok: boolean }>;
};

type ContactInput = Partial<Record<'id' | 'name' | 'email' | 'message' | 'skills' | 'quantities', unknown>>;

declare const visitorIdPattern: RegExp;

const portfolioSkillNames = new Map(portfolioSkills);
const portfolioEmail = 'sevelova.an@gmail.com';

async function sendPortfolioMessage(request: Request, env?: PortfolioContactEnv): Promise<Response> {
  if (request.method !== 'POST') return unsupported('POST');
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return json({ error: 'origin_not_allowed' }, 403);
  }
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
    return json({ error: 'invalid_message' }, 422);
  }

  const data: ContactInput | null = await request.json().catch(() => null);
  const id = data?.id;
  const name = typeof data?.name === 'string' ? data.name.trim() : '';
  const email = typeof data?.email === 'string' ? data.email.trim() : '';
  const message = typeof data?.message === 'string' ? data.message.trim() : null;
  const skills: unknown[] = Array.isArray(data?.skills) ? [...new Set<unknown>(data.skills)] : [];
  if (!name || name.length > 80 || email.length > 254 || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email) ||
      message === null || message.length > 700 || !Array.isArray(data?.skills) || !skills.every((id): id is string => typeof id === 'string' && portfolioSkillNames.has(id)) ||
      typeof id !== 'string' || !visitorIdPattern.test(id)) {
    return json({ error: 'invalid_message' }, 422);
  }

  const quantities = new Map<string, number>(skills.map((skill) => [skill, 1]));
  if (data?.quantities !== undefined) {
    if (data.quantities === null || typeof data.quantities !== 'object' || Array.isArray(data.quantities)) {
      return json({ error: 'invalid_message' }, 422);
    }
    for (const [skill, amount] of Object.entries(data.quantities)) {
      if (!quantities.has(skill) || typeof amount !== 'number' || !Number.isInteger(amount) || amount < 1 || amount > 5) {
        return json({ error: 'invalid_message' }, 422);
      }
      quantities.set(skill, amount);
    }
  }

  const mail: PortfolioMail = {
    from: env?.PORTFOLIO_FROM_EMAIL,
    to: [portfolioEmail],
    reply_to: email,
    subject: 'QA portfolio shortlist',
    text: ['Hi Anna,', '', 'I explored your QA portfolio and would like to talk about:',
      ...(skills.length ? skills.map((id) => `- ${portfolioSkillNames.get(id)} (interest: ${quantities.get(id)}/5)`) : ['No competencies selected.']), '', message, '', `From: ${name} <${email}>`].join('\n')
  };

  if (!env?.sendPortfolioTestEmail && (!env?.RESEND_API_KEY || !mail.from)) {
    return json({ error: 'email_not_configured' }, 503);
  }

  const windowStart = Math.floor(Date.now() / 3_600_000);
  const limit = await env.DB.prepare(`
    INSERT INTO portfolio_email_limit (id, window_start, attempts)
    VALUES (1, ?, 1)
    ON CONFLICT(id) DO UPDATE SET
      window_start = excluded.window_start,
      attempts = CASE WHEN portfolio_email_limit.window_start = excluded.window_start THEN portfolio_email_limit.attempts + 1 ELSE 1 END
    WHERE portfolio_email_limit.window_start <> excluded.window_start OR portfolio_email_limit.attempts < 10
  `).bind(windowStart).run();
  if (!limit.meta.changes) return json({ error: 'email_rate_limited' }, 429);

  const delivery = env.sendPortfolioTestEmail
    ? await env.sendPortfolioTestEmail(mail)
    : await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `portfolio-contact/${id}`
      },
      body: JSON.stringify(mail),
      signal: AbortSignal.timeout(8000)
    }).catch(() => null);
  return delivery?.ok ? json({ accepted: true }, 202) : json({ error: 'email_delivery_unavailable' }, 502);
}
