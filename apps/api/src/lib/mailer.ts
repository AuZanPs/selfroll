/**
 * Transactional mail through Cloudflare Email Service's `send_email` binding
 * (`EMAIL`), so there is no provider key to keep. Mail is optional: without
 * the binding and EMAIL_FROM, a local Worker prints the message to the
 * console and a deployed one logs that it could not send. Addresses and
 * links never go into a log line outside local development.
 */
import type { Bindings } from '../types';

export type Mail = {
  to: string;
  subject: string;
  heading: string;
  lines: string[];
  action?: { label: string; url: string };
};

export const mailConfigured = (env: Bindings) => Boolean(env.EMAIL && env.EMAIL_FROM);

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  );

function sender(from: string): string | { name: string; email: string } {
  const [, name, email] = /^(.+?)\s*<([^<>]+)>$/.exec(from.trim()) ?? [];
  return name && email ? { name: name.replace(/^"|"$/g, ''), email } : from;
}

/** Plain, readable mail: black on white, one button, no images or tracking. */
export function compose(mail: Mail) {
  const text = [
    mail.heading,
    '',
    ...mail.lines,
    ...(mail.action ? ['', `${mail.action.label}: ${mail.action.url}`] : []),
    '',
    'Selfroll',
  ].join('\n');
  const paragraphs = mail.lines
    .map((l) => `<p style="margin:0 0 16px">${escapeHtml(l)}</p>`)
    .join('');
  const button = mail.action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(mail.action.url)}" style="display:inline-block;background:#0f1216;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600">${escapeHtml(mail.action.label)}</a></p>`
    : '';
  const html = `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#f7f7f8;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#0f1216;font-size:16px;line-height:1.55"><div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #dee0e2;border-radius:16px;padding:32px"><p style="margin:0 0 24px;font-family:Georgia,serif;font-size:20px">Selfroll</p><h1 style="margin:0 0 16px;font-size:22px;font-weight:600">${escapeHtml(mail.heading)}</h1>${paragraphs}${button}</div></body></html>`;
  return { text, html };
}

export async function sendMail(env: Bindings, mail: Mail): Promise<void> {
  const { text, html } = compose(mail);
  if (!env.EMAIL || !env.EMAIL_FROM) {
    if (env.PUBLIC_URL.startsWith('http://localhost')) {
      console.log(`[mail:dev] to=${mail.to} subject=${mail.subject}\n${text}`);
    } else {
      console.error(
        JSON.stringify({ level: 'error', event: 'mail.not_configured', subject: mail.subject }),
      );
    }
    return;
  }
  try {
    await env.EMAIL.send({
      from: sender(env.EMAIL_FROM),
      to: mail.to,
      subject: mail.subject,
      text,
      html,
    });
  } catch (err) {
    const code = (err as { code?: unknown } | null)?.code;
    throw new Error(`mail_failed:${typeof code === 'string' ? code : 'unknown'}`);
  }
}
