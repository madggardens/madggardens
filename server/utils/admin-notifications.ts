import { getServerSupabaseClient } from './supabase';

const resendEndpoint = 'https://api.resend.com/emails';
const usersPerPage = 1000;

type AdminUser = {
  email?: string;
  app_metadata?: Record<string, unknown>;
};

type ListUsers = (options: {
  page: number;
  perPage: number;
}) => Promise<{ data: { users: AdminUser[] }; error: { message: string } | null }>;

type NotificationDependencies = {
  env?: NodeJS.ProcessEnv;
  fetch?: typeof globalThis.fetch;
  listUsers?: ListUsers;
};

export type NewGardenNotification = {
  gardenId: string;
  gardenName: string;
  submittedByEmail: string | null;
};

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function resolveReviewUrl(appBaseUrl: string) {
  return new URL('/admin', appBaseUrl).toString();
}

export function renderNewGardenEmail(input: NewGardenNotification, appBaseUrl: string) {
  const gardenName = escapeHtml(input.gardenName);
  const submittedBy = input.submittedByEmail
    ? `<p style="margin:8px 0 0;font-size:14px;line-height:1.5;color:#728373;">Enviado por ${escapeHtml(input.submittedByEmail)}</p>`
    : '';
  const reviewUrl = resolveReviewUrl(appBaseUrl);

  return {
    subject: `Nuevo jardín pendiente de revisión: ${input.gardenName}`,
    html: `<!doctype html>
<html lang="es">
  <body style="margin:0;background:#f4f7ed;color:#193c2b;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f7ed;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fffefa;border:1px solid #dce7d5;border-radius:20px;box-shadow:0 18px 50px rgba(46,78,53,.10);overflow:hidden;">
          <tr><td style="height:8px;background:#5d8e53;"></td></tr>
          <tr><td align="center" style="padding:34px 32px 16px;">
            <img src="https://madggardens.ginkgosoft.es/guerrilla-gardens-logo-simple.png" width="72" height="72" alt="Guerrilla Gardens Madrid" style="display:block;border-radius:18px;">
            <div style="margin-top:16px;font-family:Georgia,'Times New Roman',serif;font-size:27px;font-weight:700;color:#183e2a;">Guerrilla <span style="color:#5d8e53;">Gardens</span></div>
            <div style="margin-top:5px;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#728373;">Jardines urbanos de Madrid</div>
          </td></tr>
          <tr><td style="padding:12px 36px 36px;text-align:center;">
            <h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:25px;color:#193c2b;">Hay un nuevo jardín por revisar</h1>
            <p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:#4f6657;">Un usuario ha propuesto un nuevo jardín y está esperando la aprobación de un administrador.</p>
            <div style="margin:0 0 26px;padding:18px;border-radius:14px;background:#f4f7ed;border:1px solid #dce7d5;">
              <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:700;color:#193c2b;">${gardenName}</p>
              ${submittedBy}
            </div>
            <a href="${reviewUrl}" style="display:inline-block;padding:14px 24px;border-radius:12px;background:#386b47;color:#ffffff;text-decoration:none;font-size:16px;font-weight:700;">Revisar jardín</a>
            <p style="margin:28px 0 8px;font-size:13px;line-height:1.5;color:#728373;">Si el botón no funciona, copia este enlace en el navegador:</p>
            <p style="margin:0;word-break:break-all;font-size:12px;line-height:1.5;color:#4f8b62;">${reviewUrl}</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`,
    text: `Hay un nuevo jardín por revisar\n\n${input.gardenName}${input.submittedByEmail ? `\nEnviado por ${input.submittedByEmail}` : ''}\n\nRevisar jardín: ${reviewUrl}`,
  };
}

async function getAdminEmails(listUsers: ListUsers) {
  const emails = new Set<string>();

  for (let page = 1; ; page += 1) {
    const result = await listUsers({ page, perPage: usersPerPage });
    if (result.error)
      throw new Error(`No se han podido consultar los administradores: ${result.error.message}`);

    for (const user of result.data.users) {
      if (user.app_metadata?.role === 'admin' && user.email) {
        emails.add(user.email.trim().toLowerCase());
      }
    }

    if (result.data.users.length < usersPerPage) break;
  }

  return [...emails].filter(Boolean);
}

export async function notifyAdminsOfNewGarden(
  input: NewGardenNotification,
  dependencies: NotificationDependencies = {},
) {
  const env = dependencies.env ?? process.env;
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.NOTIFICATION_EMAIL_FROM?.trim();
  const appBaseUrl = env.APP_BASE_URL?.trim();

  if (!apiKey || !from || !appBaseUrl) {
    return { sent: 0, skipped: 'not_configured' as const };
  }

  const listUsers: ListUsers =
    dependencies.listUsers ??
    ((options) => getServerSupabaseClient().auth.admin.listUsers(options));
  const recipients = await getAdminEmails(listUsers);
  if (recipients.length === 0) return { sent: 0, skipped: 'no_admins' as const };

  const email = renderNewGardenEmail(input, appBaseUrl);
  const send = dependencies.fetch ?? globalThis.fetch;
  const results = await Promise.all(
    recipients.map(async (to) => {
      const response = await send(resendEndpoint, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ from, to: [to], ...email }),
      });
      if (!response.ok) throw new Error(`Resend ha respondido con HTTP ${response.status}.`);
    }),
  );

  return { sent: results.length };
}
