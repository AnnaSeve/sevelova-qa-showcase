import { type Skill } from './portfolio-catalogue.js';
import { requiredElement } from './portfolio-dom.js';

type ContactFields = { name: string; email: string; message: string };
type ShortlistedSkill = Skill & { quantity: number };

export function mountCheckout(
  dialog: HTMLDialogElement,
  getShortlist: () => ShortlistedSkill[],
  onViewChange: () => void
) {
  const heading = requiredElement('cart-title');
  const contact = requiredElement<HTMLFormElement>('contact-form');
  const draft = requiredElement('draft');
  const contactStatus = requiredElement('contact-status');
  let requestId: string | undefined;

  function renderCheckoutSummary() {
    const shortlist = getShortlist();
    requiredElement('checkout-count').textContent = String(shortlist.length);
    const selection = requiredElement<HTMLDetailsElement>('checkout-selection');
    selection.hidden = shortlist.length === 0;
    selection.open = false;
    requiredElement('checkout-summary').replaceChildren(...shortlist.map((item) => {
      const entry = document.createElement('li');
      entry.textContent = `${item.name} ×${item.quantity}`;
      return entry;
    }));
  }

  function showCheckout(active: boolean) {
    onViewChange();
    heading.textContent = active ? 'Let’s talk.' : 'Your shortlist';
    requiredElement('cart-view').hidden = active;
    requiredElement('checkout-view').hidden = !active;
    draft.hidden = true;
    contactStatus.textContent = '';
    contact.hidden = false;
    requiredElement('order-summary').hidden = false;
    requiredElement('inquiry-confirmation').hidden = true;
    if (active) renderCheckoutSummary();
    heading.focus();
  }

  requiredElement('checkout').addEventListener('click', () => showCheckout(true));
  requiredElement('back-to-cart').addEventListener('click', () => showCheckout(false));
  contact.addEventListener('input', () => {
    requestId = undefined;
    draft.hidden = true;
    contactStatus.textContent = '';
  });

  function prepareEmailDraft({ name, email, message, shortlist }: ContactFields & { shortlist: ShortlistedSkill[] }) {
    const body = [
      'Hi Anna,',
      '',
      'I explored your QA portfolio and would like to talk about:',
      ...(shortlist.length ? shortlist.map((item) => `- ${item.name} (interest: ${item.quantity}/5)`) : ['No skills selected.']),
      '',
      message.trim(),
      '',
      `From: ${name.trim()} <${email.trim()}>`
    ].join('\r\n');
    requiredElement<HTMLAnchorElement>('email-draft').href = 'mailto:sevelova.an@gmail.com?subject=' + encodeURIComponent('QA portfolio shortlist') +
      '&body=' + encodeURIComponent(body);
    draft.hidden = false;
  }

  contact.addEventListener('input', (event) => {
    if (event.target instanceof HTMLElement) event.target.removeAttribute('aria-invalid');
  });

  let submittingInquiry = false;
  dialog.addEventListener('cancel', (event) => {
    if (submittingInquiry) event.preventDefault();
  });

  contact.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = contact.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (!submit || submit.disabled) return;
    const fields = new FormData(contact);
    const name = String(fields.get('name') ?? '');
    const email = String(fields.get('email') ?? '');
    const message = String(fields.get('message') ?? '');
    const shortlist = getShortlist();
    const id = requestId ??= crypto.randomUUID();
    submittingInquiry = true;
    const navigation = [requiredElement<HTMLButtonElement>('back-to-cart'),
      dialog.querySelector<HTMLButtonElement>('.close-form button')];
    const fieldsToLock = contact.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
    submit.disabled = true;
    for (const button of navigation) if (button) button.disabled = true;
    for (const field of fieldsToLock) field.readOnly = true;
    draft.hidden = true;
    contactStatus.textContent = 'Sending…';

    try {
      const response = await fetch('/api/portfolio/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          id, name, email, message,
          skills: shortlist.map((item) => item.id),
          quantities: Object.fromEntries(shortlist.map((item) => [item.id, item.quantity]))
        })
      });
      if (response.status === 422) {
        contactStatus.textContent = 'Check your name, email, and shortlist, then try again.';
        // Take the visitor straight to the field that most likely needs fixing.
        const invalid = contact.querySelector<HTMLInputElement>(name.trim() ? 'input[name="email"]' : 'input[name="name"]');
        invalid?.setAttribute('aria-invalid', 'true');
        invalid?.focus();
        return;
      }
      if (response.status === 429) {
        contactStatus.textContent = 'The form has reached its sending limit. Try again later or open an email draft.';
        prepareEmailDraft({ name, email, message, shortlist });
        return;
      }
      if (response.status !== 202) throw new Error('Email unavailable');
      contact.reset();
      requestId = undefined;
      contactStatus.textContent = '';
      contact.hidden = true;
      requiredElement('order-summary').hidden = true;
      requiredElement('inquiry-confirmation').hidden = false;
      requiredElement('inquiry-title').focus();
    } catch {
      contactStatus.textContent = 'Direct sending is unavailable. You can open a draft in your email app.';
      prepareEmailDraft({ name, email, message, shortlist });
    } finally {
      submittingInquiry = false;
      submit.disabled = false;
      for (const button of navigation) if (button) button.disabled = false;
      for (const field of fieldsToLock) field.readOnly = false;
    }
  });

  return {
    show: showCheckout,
    invalidateSelection() {
      requestId = undefined;
      if (dialog.open && !submittingInquiry && !contact.hidden && !requiredElement('checkout-view').hidden) {
        draft.hidden = true;
        contactStatus.textContent = 'Your shortlist changed in another tab.';
        renderCheckoutSummary();
      }
    }
  };
}
