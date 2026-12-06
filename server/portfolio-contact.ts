import { reserveContactSlot, type QuotaDatabase } from './contact-quota.js';
import { json, readJsonBody, unsupported } from './http.js';
import { portfolioSkills } from './portfolio-catalog.js';
import { requestIdPattern } from './request-id.js';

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
  DB: QuotaDatabase;
  sendPortfolioTestEmail?: (mail: PortfolioMail) => { ok: boolean } | Promise<{ ok: boolean }>;
};

type ContactInput = Partial<Record<'id' | 'name' | 'email' | 'message' | 'skills' | 'quantities', unknown>>;

const portfolioSkillNames = new Map(portfolioSkills);
const portfolioEmail = 'sevelova.an@gmail.com';

export async function sendPortfolioMessage(request: Request, env?: PortfolioContactEnv): Promise<Response> {
  if (request.method !== 'POST') return unsupported('POST');
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return json({ error: 'origin_not_allowed' }, 403);
  }
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
    return json({ error: 'invalid_message' }, 422);
  }

  const payload = await readJsonBody(request);
  if (payload instanceof Response) return payload;
  const data = payload as ContactInput | null;
  const id = data?.id;
  const name = typeof data?.name === 'string' ? data.name.trim() : '';
  const email = typeof data?.email === 'string' ? data.email.trim() : '';
  const message = typeof data?.message === 'string' ? data.message.trim() : null;
  const skills: unknown[] = Array.isArray(data?.skills) ? [...new Set<unknown>(data.skills)] : [];
  if (!name || name.length > 80 || email.length > 254 || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email) ||
      message === null || message.length > 700 || !Array.isArray(data?.skills) || !skills.every((id): id is string => typeof id === 'string' && portfolioSkillNames.has(id)) ||
      typeof id !== 'string' || !requestIdPattern.test(id)) {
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
      ...(skills.length ? skills.map((id) => `- ${portfolioSkillNames.get(id)} (interest: ${quantities.get(id)}/5)`) : ['No skills selected.']), '', message, '', `From: ${name} <${email}>`].join('\n')
  };

  if (!env?.sendPortfolioTestEmail && (!env?.RESEND_API_KEY || !mail.from)) {
    return json({ error: 'email_not_configured' }, 503);
  }

  // The hosted Workers obtain this address from Cloudflare. Local requests use the shared quota.
  const releaseSlot = await reserveContactSlot(env.DB, request.headers.get('CF-Connecting-IP'));
  if (!releaseSlot) return json({ error: 'email_rate_limited' }, 429);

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
  // A timeout can be ambiguous, so hold its quota slot until the window expires.
  if (delivery && !delivery.ok) await releaseSlot();
  return delivery?.ok ? json({ accepted: true }, 202) : json({ error: 'email_delivery_unavailable' }, 502);
}
