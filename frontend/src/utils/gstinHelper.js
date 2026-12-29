import { apiRequest } from '../api/client';

export const GST_PORTAL_URL = 'https://services.gst.gov.in/services/searchtp';

export const GST_STATE_CODES = {
  '01': 'JAMMU AND KASHMIR',
  '02': 'HIMACHAL PRADESH',
  '03': 'PUNJAB',
  '04': 'CHANDIGARH',
  '05': 'UTTARAKHAND',
  '06': 'HARYANA',
  '07': 'DELHI',
  '08': 'RAJASTHAN',
  '09': 'UTTAR PRADESH',
  '10': 'BIHAR',
  '11': 'SIKKIM',
  '12': 'ARUNACHAL PRADESH',
  '13': 'NAGALAND',
  '14': 'MANIPUR',
  '15': 'MIZORAM',
  '16': 'TRIPURA',
  '17': 'MEGHALAYA',
  '18': 'ASSAM',
  '19': 'WEST BENGAL',
  '20': 'JHARKHAND',
  '21': 'ODISHA',
  '22': 'CHHATTISGARH',
  '23': 'MADHYA PRADESH',
  '24': 'GUJARAT',
  '26': 'DADRA AND NAGAR HAVELI AND DAMAN AND DIU',
  '27': 'MAHARASHTRA',
  '29': 'KARNATAKA',
  '30': 'GOA',
  '31': 'LAKSHADWEEP',
  '32': 'KERALA',
  '33': 'TAMIL NADU',
  '34': 'PUDUCHERRY',
  '35': 'ANDAMAN AND NICOBAR ISLANDS',
  '36': 'TELANGANA',
  '37': 'ANDHRA PRADESH',
  '38': 'LADAKH',
};

const GST_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function verifyGstinChecksum(rawGstin) {
  const gstin = String(rawGstin || '').trim().toUpperCase().replace(/\s+/g, '');
  if (gstin.length !== 15) return false;
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const val = GST_CHARSET.indexOf(gstin[i]);
    if (val < 0) return false;
    const factor = i % 2 === 0 ? 1 : 2;
    const product = val * factor;
    sum += Math.floor(product / 36) + (product % 36);
  }
  const checkVal = (36 - (sum % 36)) % 36;
  return GST_CHARSET[checkVal] === gstin[14];
}

export function decodeGstin(rawGstin) {
  const gstin = String(rawGstin || '').trim().toUpperCase().replace(/\s+/g, '');
  const stateCode = gstin.length >= 2 && /^\d{2}/.test(gstin) ? gstin.slice(0, 2) : '';
  const stateName = stateCode ? (GST_STATE_CODES[stateCode] || '') : '';
  const stateWithCode = stateName ? `${stateName} (${stateCode})` : '';
  const pan = gstin.length >= 12 ? gstin.slice(2, 12) : '';
  const isComplete = gstin.length === 15;
  const regexValid = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin);
  const stateValid = Boolean(stateName);
  const isValidFormat = regexValid && stateValid;
  const checksumValid = isValidFormat && verifyGstinChecksum(gstin);

  let validationError = '';
  if (isComplete) {
    if (!stateValid) {
      validationError = `Wrong GSTIN: invalid state code "${stateCode}". You can still save manually if unregistered.`;
    } else if (!regexValid) {
      validationError = 'Wrong GSTIN format. Verify on GST portal or save manually if unregistered.';
    } else if (!checksumValid) {
      validationError = 'Wrong GSTIN: check digit mismatch (possible typo). Verify on GST portal or save manually.';
    }
  }

  return {
    gstin,
    stateCode,
    stateName,
    stateWithCode,
    pan,
    isComplete,
    isValidFormat,
    checksumValid,
    wrongGstin: isComplete && (!isValidFormat || !checksumValid),
    validationError,
  };
}

export function matchStateDropdown(rawState, options = []) {
  const s = String(rawState || '').trim().toUpperCase();
  if (!s) return '';
  const cleaned = s.replace(/\s*\(\d{2}\)\s*$/, '').trim();
  return (
    options.find((opt) => opt.toUpperCase() === s)
    || options.find((opt) => opt.toUpperCase() === cleaned)
    || options.find((opt) => opt.toUpperCase().startsWith(cleaned))
    || ''
  );
}

export async function fetchGstinDetails(rawGstin) {
  const gstin = String(rawGstin || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!gstin || gstin.length < 2) {
    throw new Error('Please enter a valid 15-character GSTIN.');
  }
  return apiRequest(`/api/company/gstin-lookup/${encodeURIComponent(gstin)}`);
}

export function formatLookupAddress(res) {
  return [res?.address, res?.addressLine2, res?.place, res?.stateWithCode || res?.stateName, res?.pincode]
    .filter(Boolean)
    .join(', ');
}
