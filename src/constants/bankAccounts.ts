export type SupportedBankId = 'CBE' | 'BOA' | 'AWASH';

export interface BusinessBankAccount {
  id: SupportedBankId;
  bankName: string;
  shortName: string;
  accountNumber: string;
  accountHolder: string;
  isConfigured: boolean;
}

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

const ACCOUNT_HOLDER = env.VITE_BANK_ACCOUNT_HOLDER?.trim() || 'Kasma Tech Shop Enterprise';

export const BUSINESS_BANK_ACCOUNTS: Record<SupportedBankId, BusinessBankAccount> = {
  CBE: {
    id: 'CBE',
    bankName: 'Commercial Bank of Ethiopia (CBE)',
    shortName: 'CBE',
    accountNumber: env.VITE_CBE_ACCOUNT?.trim() || 'SET_VITE_CBE_ACCOUNT_IN_ENV',
    accountHolder: ACCOUNT_HOLDER,
    isConfigured: Boolean(env.VITE_CBE_ACCOUNT?.trim()),
  },
  BOA: {
    id: 'BOA',
    bankName: 'Bank of Abyssinia',
    shortName: 'Abyssinia',
    accountNumber: env.VITE_BOA_ACCOUNT?.trim() || 'SET_VITE_BOA_ACCOUNT_IN_ENV',
    accountHolder: ACCOUNT_HOLDER,
    isConfigured: Boolean(env.VITE_BOA_ACCOUNT?.trim()),
  },
  AWASH: {
    id: 'AWASH',
    bankName: 'Awash International Bank',
    shortName: 'Awash',
    accountNumber: env.VITE_AWASH_ACCOUNT?.trim() || 'SET_VITE_AWASH_ACCOUNT_IN_ENV',
    accountHolder: ACCOUNT_HOLDER,
    isConfigured: Boolean(env.VITE_AWASH_ACCOUNT?.trim()),
  },
};
