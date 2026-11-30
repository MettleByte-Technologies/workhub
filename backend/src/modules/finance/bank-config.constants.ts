export const BANK_OPTIONS = ['ICICI', 'IndusInd'] as const;

export type BankType = (typeof BANK_OPTIONS)[number];

export interface BankFieldCapability {
  usesBeneficiaryCode: boolean;
  beneficiaryCodeRequired: boolean;
}

export const BANK_FIELD_CONFIG: Record<BankType, BankFieldCapability> = {
  ICICI: {
    usesBeneficiaryCode: true,
    beneficiaryCodeRequired: true,
  },
  IndusInd: {
    usesBeneficiaryCode: true,
    beneficiaryCodeRequired: false,
  },
};

export const TRANSACTION_TYPE_DISPLAY_MAP: Record<string, 'NEFT' | 'IMPS' | 'IFTO' | 'RTGS'> = {
  N: 'NEFT',
  NEFT: 'NEFT',
  IMPS: 'IMPS',
  I: 'IFTO',
  IFTO: 'IFTO',
  R: 'RTGS',
  RTGS: 'RTGS',
};

export function normalizeDisplayTransactionType(rawType?: string | null): string {
  if (!rawType) return '';
  const key = rawType.trim().toUpperCase();
  return TRANSACTION_TYPE_DISPLAY_MAP[key] || rawType;
}
