export const INDIAN_STATES = [
  'Tamil Nadu',
  'Kerala',
  'Karnataka',
  'Andhra Pradesh',
  'Telangana',
  'Puducherry',
  'Maharashtra',
  'Delhi',
  'Gujarat',
  'Rajasthan',
  'Uttar Pradesh',
  'West Bengal',
  'Madhya Pradesh',
  'Bihar',
  'Odisha',
  'Punjab',
  'Haryana',
  'Assam',
  'Jharkhand',
  'Chhattisgarh',
  'Uttarakhand',
  'Himachal Pradesh',
  'Goa',
  'Tripura',
  'Meghalaya',
  'Manipur',
  'Nagaland',
  'Mizoram',
  'Arunachal Pradesh',
  'Sikkim',
] as const;

export const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+65', label: 'Singapore (+65)' },
  { code: '+60', label: 'Malaysia (+60)' },
] as const;

/**
 * Extracts local mobile digits and formats consistently with country code.
 */
export function normalizeIndianMobile(raw: string, countryCode = '+91'): {
  digits: string;
  formatted: string;
  valid: boolean;
} {
  let digits = raw.replace(/\D/g, '');
  if (countryCode === '+91') {
    if (digits.length === 12 && digits.startsWith('91')) {
      digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    const valid = /^[6-9]\d{9}$/.test(digits);
    return { digits, formatted: `+91 ${digits}`, valid };
  }
  const valid = digits.length >= 7 && digits.length <= 12;
  return { digits, formatted: `${countryCode} ${digits}`, valid };
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isValidPinCode(pin: string): boolean {
  return /^\d{6}$/.test(pin.trim());
}
