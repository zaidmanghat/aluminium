import dayjs from 'dayjs';

export const formatPKR = (amount) => {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return 'PKR 0.00';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  return `${sign}PKR ${abs.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatNumber = (val, decimals = 2) => {
  const num = Number(val || 0);
  if (Number.isNaN(num)) return '0';
  return num.toLocaleString('en-PK', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

export const formatDate = (value, fmt = 'DD MMM YYYY') => {
  if (!value) return '—';
  const d = dayjs(value);
  return d.isValid() ? d.format(fmt) : value;
};

export const todayISO = () => dayjs().format('YYYY-MM-DD');

export const buildWhatsAppUrl = (phone, message) => {
  const cleaned = String(phone || '').replace(/[^\d]/g, '');
  const normalized = cleaned.startsWith('0') ? `92${cleaned.slice(1)}` : cleaned;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
};

export const extractApiError = (err, fallback = 'An unexpected error occurred.') => {
  if (!err) return fallback;
  const data = err.data || err;
  if (typeof data === 'string') return data;
  if (data.detail) {
    if (typeof data.detail === 'string') return data.detail;
    if (Array.isArray(data.detail)) return data.detail.join(', ');
    if (typeof data.detail === 'object') {
      return Object.entries(data.detail)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
        .join(' | ');
    }
  }
  return err.error || fallback;
};

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function intToWords(n) {
  if (n === 0) return 'Zero';
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`.trim();
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ' ' + intToWords(n % 100) : ''}`.trim();
  if (n < 1_000_000) return `${intToWords(Math.floor(n / 1000))} Thousand${n % 1000 ? ' ' + intToWords(n % 1000) : ''}`.trim();
  if (n < 1_000_000_000) return `${intToWords(Math.floor(n / 1_000_000))} Million${n % 1_000_000 ? ' ' + intToWords(n % 1_000_000) : ''}`.trim();
  return `${intToWords(Math.floor(n / 1_000_000_000))} Billion${n % 1_000_000_000 ? ' ' + intToWords(n % 1_000_000_000) : ''}`.trim();
}

export const amountToWordsPKR = (amount) => {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return 'Rupees Zero Only';
  const abs = Math.abs(num);
  const rupees = Math.floor(abs);
  const paisa = Math.round((abs - rupees) * 100);
  const words = `Rupees ${intToWords(rupees)}${paisa > 0 ? ` and ${intToWords(paisa)} Paisa` : ''} Only`;
  return num < 0 ? `Minus ${words}` : words;
};
