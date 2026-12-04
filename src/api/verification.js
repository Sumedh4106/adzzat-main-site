import { api, withRetry } from './client';

/**
 * Submit the identity verification packet for a verification-required job.
 * `fields` carries the identity form values; `files` carries File objects
 * for idDocument, addressDocument and selfie.
 *
 * @param {string} token JWT
 * @param {string|number} jobId
 * @param {{
 *   legalFirstName: string, legalLastName: string, dateOfBirth: string,
 *   country: string, state: string, city: string, postalCode: string,
 *   addressLine: string, idDocumentType: string, addressDocumentType: string,
 *   consent: boolean,
 * }} fields
 * @param {{ idDocument: File, addressDocument: File, selfie: File }} files
 */
export async function submitVerification(token, jobId, fields, files) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    formData.append(key, typeof value === 'boolean' ? String(value) : value ?? '');
  });
  formData.append('idDocument', files.idDocument);
  formData.append('addressDocument', files.addressDocument);
  formData.append('selfie', files.selfie);

  const { data } = await api.post(`/api/v1/jobs/${jobId}/verification`, formData, {
    headers: { Authorization: `Bearer ${token}` },
    timeout: 60_000, // three uploads in one request
  });
  return data;
}

/**
 * The caller's own verification state: whether a submission exists, its
 * review status, and per-type decisions (ID / ADDRESS).
 * @param {string} token JWT
 */
export async function getMyVerification(token) {
  return withRetry(async () => {
    const { data } = await api.get('/api/v1/user/verification', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return data;
  });
}

/** Document types the backend accepts for the government-ID upload. */
export const ID_DOCUMENT_TYPES = [
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'DRIVERS_LICENSE', label: "Driver's license" },
  { value: 'NATIONAL_ID', label: 'National ID (masked Aadhaar, NIC, EU ID card…)' },
  { value: 'VOTER_ID', label: 'Voter ID' },
  { value: 'PAN_CARD', label: 'PAN card' },
];

/** Document types the backend accepts for proof of address. */
export const ADDRESS_DOCUMENT_TYPES = [
  { value: 'UTILITY_BILL', label: 'Utility bill (last 3 months)' },
  { value: 'BANK_STATEMENT', label: 'Bank statement (last 6 months)' },
  { value: 'RENTAL_AGREEMENT', label: 'Rental agreement (current)' },
  { value: 'GOVERNMENT_LETTER', label: 'Government letter / tax notice' },
  { value: 'OTHER', label: 'Other official document' },
];
