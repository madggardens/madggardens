export const testAccounts = [
  { email: 'admin@test.com', role: 'admin' },
  { email: 'user1@test.com', role: 'user' },
  { email: 'user2@test.com', role: 'user' },
] as const;

export const testAccountPassword = 'Guerrilla-test-2026!';

const stagingProjectRef = 'rhncblgdqoxuyoeinska';

export function isTestAccount(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  return testAccounts.some((account) => account.email === normalizedEmail);
}

export function supportsDirectTestLogin(supabaseUrl: string) {
  const host = new URL(supabaseUrl).hostname;
  return (
    host === 'localhost' || host === '127.0.0.1' || host === `${stagingProjectRef}.supabase.co`
  );
}

export { stagingProjectRef };
