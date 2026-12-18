import { describe, expect, it } from 'vitest';

import {
  ACCOUNT_DELETION_CONFIRMATION,
  confirmsAccountDeletion,
} from './account-deletion-confirmation';

describe('account deletion confirmation', () => {
  it('only accepts the required confirmation phrase', () => {
    expect(confirmsAccountDeletion(ACCOUNT_DELETION_CONFIRMATION)).toBe(true);
    expect(confirmsAccountDeletion('ELIMINAR')).toBe(false);
    expect(confirmsAccountDeletion('Quiero eliminar mi cuenta')).toBe(false);
    expect(confirmsAccountDeletion(null)).toBe(false);
  });
});
