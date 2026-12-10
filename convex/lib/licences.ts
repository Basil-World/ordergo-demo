// Food-business licence (FSSAI) and GST registration numbers, checked the
// same way in the onboarding form and on the server.

// FSSAI licence or registration number: 14 digits.
export const FSSAI_PATTERN = /^\d{14}$/;

// GSTIN: 2-digit state code, 10-character PAN, entity number, "Z", checksum.
export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const normalizeFssai = (value: string) => value.replace(/[\s-]/g, "");
export const normalizeGstin = (value: string) => value.replace(/\s/g, "").toUpperCase();

export const FSSAI_MESSAGE = "Enter the 14-digit FSSAI licence number";
export const GSTIN_MESSAGE = "Enter a valid 15-character GSTIN";
