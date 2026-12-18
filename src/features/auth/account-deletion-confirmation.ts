export const ACCOUNT_DELETION_CONFIRMATION = 'quiero eliminar mi cuenta';

export function confirmsAccountDeletion(value: string | null) {
  return value?.trim() === ACCOUNT_DELETION_CONFIRMATION;
}
