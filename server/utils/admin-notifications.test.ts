import { describe, expect, it, vi } from 'vitest';

import { notifyAdminsOfNewGarden, renderNewGardenEmail } from './admin-notifications';

const notification = {
  gardenId: '0195f5d0-8e50-7a5c-bc2d-7c0e81d52162',
  gardenName: 'Jardín <del barrio>',
  submittedByEmail: 'vecina@example.com',
};

describe('new garden admin notifications', () => {
  it('renders the branded email and escapes user content', () => {
    const email = renderNewGardenEmail(notification, 'https://gardens.example.com');

    expect(email.subject).toContain(notification.gardenName);
    expect(email.html).toContain('Guerrilla <span');
    expect(email.html).toContain('Jardín &lt;del barrio&gt;');
    expect(email.html).not.toContain('Jardín <del barrio>');
    expect(email.html).toContain('https://gardens.example.com/admin');
  });

  it('sends an individual email to every administrator', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    const listUsers = vi.fn().mockResolvedValue({
      data: {
        users: [
          { email: 'ADMIN@example.com', app_metadata: { role: 'admin' } },
          { email: 'member@example.com', app_metadata: { role: 'user' } },
          { email: 'second@example.com', app_metadata: { role: 'admin' } },
        ],
      },
      error: null,
    });

    const result = await notifyAdminsOfNewGarden(notification, {
      env: {
        RESEND_API_KEY: 'resend-secret',
        NOTIFICATION_EMAIL_FROM: 'Guerrilla Gardens Madrid <no-reply@example.com>',
        APP_BASE_URL: 'https://gardens.example.com',
      },
      fetch,
      listUsers,
    });

    expect(result).toEqual({ sent: 2 });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls.map((call) => JSON.parse(call[1].body as string).to)).toEqual([
      ['admin@example.com'],
      ['second@example.com'],
    ]);
  });

  it('does not query users or send email when notifications are not configured', async () => {
    const fetch = vi.fn();
    const listUsers = vi.fn();

    await expect(
      notifyAdminsOfNewGarden(notification, { env: {}, fetch, listUsers }),
    ).resolves.toEqual({ sent: 0, skipped: 'not_configured' });
    expect(listUsers).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
});
