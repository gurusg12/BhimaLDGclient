import { formatDate } from './format.js';
import { normalizeWhatsAppPhone } from './whatsapp.js';

const MODE_SHORT = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  half_yearly: 'Half-Yearly',
  yearly: 'Yearly',
  single: 'Single',
};

function formatRsSms(paise) {
  const num = Number(paise || 0) / 100;
  return `Rs.${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

function diffCalendarDays(targetIso, baseIso = getTodayIso()) {
  if (!targetIso) return null;
  const a = new Date(`${targetIso}T00:00:00Z`);
  const b = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

function addDaysIso(isoDate, days) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

export function buildSmsUrl(phone, message, defaultCountryCode = '91') {
  const normalized = normalizeWhatsAppPhone(phone, defaultCountryCode);
  if (!normalized || normalized.length < 10) return '';
  // ?&body= works reliably across both Android and iOS native Messages apps
  return `sms:+${normalized}?&body=${encodeURIComponent(message || '')}`;
}

export function getSmsMetrics(text) {
  const str = String(text || '');
  const length = str.length;
  // Detect non-ASCII / Unicode characters which switch SMS from GSM-7 (160/153) to UCS-2 (70/67)
  const isUnicode = /[^\x20-\x7E\r\n]/.test(str);
  const singleLimit = isUnicode ? 70 : 160;
  const multiLimit = isUnicode ? 67 : 153;
  const segments = length === 0 ? 0 : length <= singleLimit ? 1 : Math.ceil(length / multiLimit);
  return {
    length,
    segments,
    encoding: isUnicode ? 'Unicode' : 'GSM-7',
    perSegmentLimit: segments <= 1 ? singleLimit : multiLimit,
  };
}

function buildSmsFooter(firm, settings) {
  const agency = firm?.firmName || 'LIC Advisory';
  const advisor = firm?.agentName ? ` - ${firm.agentName}` : '';
  const code = firm?.agencyCode ? ` (Code: ${firm.agencyCode})` : '';
  const contact = firm?.phone ? ` Call: ${firm.phone}` : '';
  const upi = settings?.upiId ? `\nUPI: ${settings.upiId}` : '';
  const note = settings?.footerNote ? `\n${settings.footerNote}` : '';
  return `${upi}${note}\n- ${agency}${advisor}${code}.${contact}`.trim();
}

export function generateLicSmsMessage({
  templateType = 'premium_due',
  lang = 'en',
  context,
  selectedPolicyId = 'all',
  selectedReceiptId = '',
  selectedMaturityId = '',
}) {
  if (!context || !context.customer) return { title: 'LIC SMS Reminder', message: '' };

  const { customer, policies = [], loans = [], maturities = [], recentCollections = [], firm = {}, settings = {} } = context;
  const graceDays = Number(settings.gracePeriodDays ?? 30);
  const activePolicies = policies.filter((p) => ['active', 'lapsed'].includes(p.status));
  const targetPolicies =
    selectedPolicyId && selectedPolicyId !== 'all'
      ? policies.filter((p) => String(p.id) === String(selectedPolicyId))
      : activePolicies.length > 0
      ? activePolicies
      : policies;

  const primaryPolicy = targetPolicies[0] || policies[0] || null;
  const isAnyOverdue = targetPolicies.some((p) => {
    const diff = diffCalendarDays(p.next_due_date);
    return diff !== null && diff < 0;
  });
  const footer = buildSmsFooter(firm, settings);

  // 1. PREMIUM DUE OR OVERDUE SMS
  if (templateType === 'premium_due' || templateType === 'overdue') {
    const urgent = templateType === 'overdue' || isAnyOverdue;
    const header = urgent ? 'URGENT LIC PREMIUM OVERDUE' : 'LIC PREMIUM DUE REMINDER';
    const greeting = lang === 'hinglish' ? `Namaste ${customer.full_name} ji,` : `Dear ${customer.full_name} ji,`;

    if (targetPolicies.length === 0) {
      const msg = [
        `${header}`,
        greeting,
        lang === 'hinglish'
          ? 'Aapki LIC policy se jude kisi bhi update ya premium seva ke liye sampark karein.'
          : 'Please contact us for any LIC policy service or premium schedule assistance.',
        footer,
      ].join('\n');
      return {
        title: `LIC SMS — ${customer.full_name}`,
        dueDate: '',
        policyId: null,
        message: msg,
      };
    }

    if (targetPolicies.length === 1) {
      const p = targetPolicies[0];
      const diff = diffCalendarDays(p.next_due_date);
      const effectiveGrace = p.premium_mode === 'monthly' ? Math.min(15, graceDays || 15) : (graceDays || 30);
      const graceEnd = addDaysIso(p.next_due_date, effectiveGrace);
      const statusText =
        diff !== null && diff < 0
          ? `Overdue by ${Math.abs(diff)}d`
          : diff === 0
          ? 'Due Today'
          : diff !== null
          ? `Due in ${diff}d`
          : '';

      const lines = [
        `${header}`,
        greeting,
        `Policy No: ${p.policy_number} (${p.plan_name})`,
        `Sum Assured: ${formatRsSms(p.sum_assured_paise)} | Mode: ${MODE_SHORT[p.premium_mode] || p.premium_mode}`,
        `Due Date: ${formatDate(p.next_due_date)}${statusText ? ` [${statusText}]` : ''}`,
        graceEnd ? `Grace Ends: ${formatDate(graceEnd)}` : '',
        `Payable: ${formatRsSms(p.total_premium_paise)}${p.gst_paise > 0 ? ` (Incl. GST ${formatRsSms(p.gst_paise)})` : ''}`,
        lang === 'hinglish'
          ? 'Kripya samay par bhugtan karein. Paid ho toh ignore karein.'
          : 'Kindly pay on time to keep life cover active. Ignore if paid.',
        footer,
      ].filter(Boolean);

      return {
        title: `${urgent ? 'Overdue' : 'Premium Due'} SMS — Policy ${p.policy_number}`,
        dueDate: p.next_due_date || '',
        policyId: p.id,
        message: lines.join('\n'),
      };
    }

    // Multiple policies consolidated SMS
    let grandTotal = 0;
    const itemLines = targetPolicies.map((p, idx) => {
      grandTotal += Number(p.total_premium_paise || 0);
      return `${idx + 1}) Pol ${p.policy_number} (${p.plan_name}): ${formatRsSms(p.total_premium_paise)} due ${formatDate(p.next_due_date)}`;
    });

    const lines = [
      `${header} (${targetPolicies.length} Policies)`,
      greeting,
      ...itemLines,
      `Total Payable: ${formatRsSms(grandTotal)}`,
      lang === 'hinglish'
        ? 'Kripya due date se pehle payment karein. Paid ho toh ignore karein.'
        : 'Kindly arrange payment before due date. Ignore if already paid.',
      footer,
    ];

    return {
      title: `${urgent ? 'Overdue' : 'Premium Due'} SMS — ${customer.full_name}`,
      dueDate: primaryPolicy?.next_due_date || '',
      policyId: null,
      message: lines.join('\n'),
    };
  }

  // 2. COMPLETE PORTFOLIO SMS
  if (templateType === 'portfolio') {
    const totalSA = activePolicies.reduce((s, p) => s + Number(p.sum_assured_paise || 0), 0);
    const lines = [
      'LIC PORTFOLIO SUMMARY',
      lang === 'hinglish' ? `Namaste ${customer.full_name} ji,` : `Dear ${customer.full_name} ji,`,
      `Client: ${customer.customer_code} | KYC: ${String(customer.kyc_status || 'pending').toUpperCase()}`,
      `Active Policies: ${activePolicies.length} | Total Cover: ${formatRsSms(totalSA)}`,
    ];

    policies.forEach((p, idx) => {
      lines.push(
        `${idx + 1}) Pol ${p.policy_number} (${p.plan_name}): SA ${formatRsSms(p.sum_assured_paise)}, Prem ${formatRsSms(p.total_premium_paise)}, Due ${formatDate(p.next_due_date)}`
      );
    });

    if (loans.length > 0) {
      const loanTotal = loans.reduce((s, l) => s + Number(l.outstanding_principal_paise || 0), 0);
      lines.push(`Active Policy Loan Bal: ${formatRsSms(loanTotal)}`);
    }

    lines.push(footer);
    return {
      title: `LIC Portfolio SMS — ${customer.full_name}`,
      dueDate: '',
      policyId: null,
      message: lines.join('\n'),
    };
  }

  // 3. MATURITY INTIMATION SMS
  if (templateType === 'maturity') {
    const mat =
      maturities.find((m) => String(m.id) === String(selectedMaturityId)) ||
      maturities.find((m) => String(m.policy_id) === String(selectedPolicyId)) ||
      maturities[0] ||
      null;
    const pol = mat ? policies.find((p) => p.id === mat.policy_id) || primaryPolicy : primaryPolicy;

    const lines = [
      'LIC MATURITY INTIMATION',
      lang === 'hinglish' ? `Namaste ${customer.full_name} ji,` : `Dear ${customer.full_name} ji,`,
      `Policy No: ${mat?.policy_number || pol?.policy_number || '-'} (${mat?.plan_name || pol?.plan_name || '-'})`,
      `Maturity Date: ${formatDate(mat?.maturity_date || pol?.maturity_date)}`,
      `Sum Assured: ${formatRsSms(mat?.expected_sum_paise ?? pol?.sum_assured_paise ?? 0)}`,
      mat && mat.total_expected_paise > 0 ? `Est. Payout: ${formatRsSms(mat.total_expected_paise)}` : '',
      lang === 'hinglish'
        ? 'Timely NEFT payout ke liye Original Bond, Form 3825, Cancelled Cheque & PAN/Aadhaar jama karein.'
        : 'Please submit Original Policy Bond, Form 3825, Cancelled Cheque & PAN/Aadhaar for timely NEFT payout.',
      footer,
    ].filter(Boolean);

    return {
      title: `Maturity SMS — Policy ${mat?.policy_number || pol?.policy_number || customer.full_name}`,
      dueDate: mat?.maturity_date || pol?.maturity_date || '',
      policyId: mat?.policy_id || pol?.id || null,
      message: lines.join('\n'),
    };
  }

  // 4. PAYMENT RECEIPT SMS
  if (templateType === 'receipt') {
    const rec =
      recentCollections.find((r) => String(r.id) === String(selectedReceiptId)) ||
      recentCollections.find((r) => String(r.policy_id) === String(selectedPolicyId)) ||
      recentCollections[0] ||
      null;

    const lines = [
      'LIC PREMIUM RECEIPT',
      lang === 'hinglish' ? `Namaste ${customer.full_name} ji,` : `Dear ${customer.full_name} ji,`,
    ];

    if (rec) {
      lines.push(
        `Received ${formatRsSms(rec.total_amount_paise)} via ${String(rec.payment_mode || '').toUpperCase()}${rec.payment_reference ? ` (${rec.payment_reference})` : ''}.`,
        `Receipt No: ${rec.receipt_number} | Date: ${formatDate(rec.collection_date)}`,
        `Policy No: ${rec.policy_number} | Due Paid: ${formatDate(rec.due_date)}`,
        rec.policy_next_due_date ? `Next Due Date: ${formatDate(rec.policy_next_due_date)}` : ''
      );
    } else {
      lines.push('No posted premium receipt found on file yet.');
    }

    lines.push(footer);
    return {
      title: rec ? `Payment Receipt SMS — ${rec.receipt_number}` : `Payment Receipt SMS — ${customer.full_name}`,
      dueDate: rec?.policy_next_due_date || '',
      policyId: rec?.policy_id || null,
      message: lines.filter(Boolean).join('\n'),
    };
  }

  return {
    title: `SMS Reminder — ${customer.full_name}`,
    dueDate: '',
    policyId: null,
    message: `Dear ${customer.full_name} ji,\n${footer}`,
  };
}
