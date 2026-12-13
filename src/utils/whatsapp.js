import { formatDate, formatINR } from './format.js';

const DIVIDER = '────────────────────────';

const MODE_LABELS = {
  monthly: 'Monthly (ECS / NACH)',
  quarterly: 'Quarterly',
  half_yearly: 'Half-Yearly',
  yearly: 'Yearly (Annual)',
  single: 'Single Premium',
};

export function normalizeWhatsAppPhone(rawPhone, defaultCountryCode = '91') {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  const cc = String(defaultCountryCode || '91').replace(/\D/g, '') || '91';
  if (digits.length === 10) return `${cc}${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `${cc}${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppUrl(phone, message, defaultCountryCode = '91') {
  const normalized = normalizeWhatsAppPhone(phone, defaultCountryCode);
  if (!normalized || normalized.length < 10) return '';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message || '')}`;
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

function formatDueCountdown(dueDate, lang) {
  const diff = diffCalendarDays(dueDate);
  if (diff === null) return '';
  if (diff < 0) {
    const overdue = Math.abs(diff);
    return lang === 'hinglish'
      ? `⚠️ *${overdue} din se Overdue*`
      : `⚠️ *Overdue by ${overdue} day${overdue === 1 ? '' : 's'}*`;
  }
  if (diff === 0) {
    return lang === 'hinglish' ? '⏰ *Aaj Due Hai (Due Today)*' : '⏰ *Due Today*';
  }
  return lang === 'hinglish'
    ? `⏳ *${diff} din bache hain*`
    : `⏳ *Due in ${diff} day${diff === 1 ? '' : 's'}*`;
}

function buildSignatureBlock(firm, settings) {
  const lines = [DIVIDER];
  if (settings?.upiId) {
    lines.push(`💳 *Agency UPI / Payment Help:* \`${settings.upiId}\``);
  }
  if (settings?.footerNote) {
    lines.push(`_${settings.footerNote}_`);
  }
  lines.push(`🏢 *${firm?.firmName || 'LIC Advisory Desk'}*`);
  if (firm?.agentName) {
    lines.push(`👤 *Authorized LIC Advisor:* ${firm.agentName}`);
  }
  const codes = [
    firm?.agencyCode ? `Agency Code: ${firm.agencyCode}` : '',
    firm?.branchCode ? `Branch: ${firm.branchCode}` : '',
    firm?.divisionName ? `Div: ${firm.divisionName}` : '',
  ].filter(Boolean);
  if (codes.length) {
    lines.push(`🔖 ${codes.join(' | ')}`);
  }
  if (firm?.phone) {
    lines.push(`📞 *Helpline / WhatsApp:* ${firm.phone}`);
  }
  const loc = [firm?.address, firm?.city].filter(Boolean).join(', ');
  if (loc) {
    lines.push(`📍 ${loc}`);
  }
  lines.push('_Zindagi Ke Saath Bhi, Zindagi Ke Baad Bhi_ 🙏');
  return lines.join('\n');
}

function formatSinglePolicyDueBlock(policy, gracePeriodDays, lang) {
  const planTitle = policy.plan_number
    ? `${policy.plan_name} (Table ${policy.plan_number})`
    : policy.plan_name;
  const modeLabel = MODE_LABELS[policy.premium_mode] || policy.premium_mode;
  const effectiveGrace = policy.premium_mode === 'monthly' ? Math.min(15, gracePeriodDays || 15) : (gracePeriodDays || 30);
  const graceEnd = addDaysIso(policy.next_due_date, effectiveGrace);
  const countdown = formatDueCountdown(policy.next_due_date, lang);

  const lines = [
    `📋 *Policy No.:* ${policy.policy_number}`,
    `📑 *LIC Plan:* ${planTitle}`,
    `🛡️ *Sum Assured:* ${formatINR(policy.sum_assured_paise)}`,
    `🔄 *Mode:* ${modeLabel}`,
    `📅 *Premium Due Date:* *${formatDate(policy.next_due_date)}*${countdown ? ` (${countdown})` : ''}`,
  ];
  if (graceEnd) {
    lines.push(`🗓️ *Grace Period Ends:* ${formatDate(graceEnd)} (${effectiveGrace} days)`);
  }
  if (policy.gst_paise > 0) {
    lines.push(`💵 *Base Premium:* ${formatINR(policy.premium_amount_paise)}`);
    lines.push(`🧾 *GST:* ${formatINR(policy.gst_paise)}`);
  }
  lines.push(`💰 *Total Premium Payable:* *${formatINR(policy.total_premium_paise)}*`);
  if (policy.maturity_date) {
    lines.push(`🎯 *Maturity Date:* ${formatDate(policy.maturity_date)}`);
  }
  return lines.join('\n');
}

export function generateLicWhatsAppMessage({
  templateType = 'premium_due',
  lang = 'en',
  context,
  selectedPolicyId = 'all',
  selectedReceiptId = '',
  selectedMaturityId = '',
}) {
  if (!context || !context.customer) return { title: 'LIC WhatsApp Reminder', message: '' };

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

  const sig = buildSignatureBlock(firm, settings);
  const greeting =
    lang === 'hinglish'
      ? `Namaste *${customer.full_name}* ji 🙏`
      : `Dear *${customer.full_name}* ji,`;

  // 1. PREMIUM DUE OR OVERDUE REMINDER
  if (templateType === 'premium_due' || templateType === 'overdue') {
    const urgent = templateType === 'overdue' || isAnyOverdue;
    const header = urgent
      ? '⚠️ *URGENT: LIC PREMIUM OVERDUE REMINDER*'
      : '🏛️ *LIC PREMIUM DUE REMINDER*';

    const intro =
      lang === 'hinglish'
        ? urgent
          ? 'Aapki LIC policy ka premium due date paar ho chuka hai. Kripya jald se jald payment kar dein taaki aapka life cover bina rukawat chalu rahe aur late fee / revival formalities se bach sakein.'
          : 'Aapki LIC policy ka agla premium jald due hone wala hai. Policy ki details neeche di gayi hain:'
        : urgent
        ? 'This is an urgent reminder that your LIC policy premium is past its due date. Kindly arrange payment at the earliest to keep your life cover active and avoid late fee or revival formalities.'
        : 'This is a courteous reminder regarding your upcoming LIC policy premium. Please find your policy & due details below:';

    const bodyParts = [
      header,
      DIVIDER,
      greeting,
      '',
      intro,
      '',
      `👤 *Policyholder:* ${customer.full_name} (${customer.customer_code})`,
    ];

    if (targetPolicies.length === 0) {
      bodyParts.push('', '_No active due policies are currently linked on file. Please reply if you need assistance with a policy._');
    } else if (targetPolicies.length === 1) {
      bodyParts.push('', formatSinglePolicyDueBlock(targetPolicies[0], graceDays, lang));
    } else {
      let grandTotalPaise = 0;
      bodyParts.push('', `📌 *Total Policies Listed:* ${targetPolicies.length}`);
      targetPolicies.forEach((p, idx) => {
        grandTotalPaise += Number(p.total_premium_paise || 0);
        bodyParts.push('', `*${idx + 1}. Policy ${p.policy_number}* — ${p.plan_name}`);
        bodyParts.push(formatSinglePolicyDueBlock(p, graceDays, lang));
      });
      bodyParts.push('', DIVIDER, `🧮 *Combined Premium Payable:* *${formatINR(grandTotalPaise)}*`);
    }

    if (loans.length > 0) {
      const totalLoan = loans.reduce((acc, l) => acc + Number(l.outstanding_principal_paise || 0), 0);
      bodyParts.push('', `🏦 *Active Policy Loan Balance:* ${formatINR(totalLoan)} (${loans.length} loan${loans.length === 1 ? '' : 's'})`);
    }

    const closing =
      lang === 'hinglish'
        ? '✅ Agar aapne payment already kar diya hai, toh kripya receipt share kar dein ya is message ko ignore karein.\n💬 Payment ya policy service ke liye mujhe reply ya call karein.'
        : '✅ If you have already paid this premium, kindly share the receipt screenshot so we can update your records.\n💬 Reply to this message or call us for seamless payment assistance.';

    bodyParts.push('', closing, '', sig);

    const title = primaryPolicy
      ? `${urgent ? 'Overdue' : 'Premium Due'} WhatsApp — Policy ${primaryPolicy.policy_number}`
      : `LIC Premium Due WhatsApp — ${customer.full_name}`;

    return {
      title,
      dueDate: primaryPolicy?.next_due_date || '',
      policyId: targetPolicies.length === 1 ? targetPolicies[0].id : null,
      message: bodyParts.join('\n'),
    };
  }

  // 2. COMPLETE CUSTOMER PORTFOLIO SUMMARY
  if (templateType === 'portfolio') {
    const totalSumAssured = activePolicies.reduce((s, p) => s + Number(p.sum_assured_paise || 0), 0);
    const intro =
      lang === 'hinglish'
        ? 'Aapke LIC Insurance Portfolio ka complete update aur active policies ki details neeche di gayi hain:'
        : 'Please find below the complete summary of your LIC Insurance Portfolio registered with our agency:';

    const lines = [
      '📊 *LIC POLICYHOLDER PORTFOLIO SUMMARY*',
      DIVIDER,
      greeting,
      '',
      intro,
      '',
      `👤 *Name:* ${customer.full_name}`,
      `🆔 *Client Code:* ${customer.customer_code}`,
      `📱 *Mobile:* ${customer.phone}`,
      `✅ *KYC Status:* ${String(customer.kyc_status || 'pending').toUpperCase()}`,
      `🛡️ *Total Active Life Cover:* *${formatINR(totalSumAssured)}* (${activePolicies.length} active polic${activePolicies.length === 1 ? 'y' : 'ies'})`,
    ];

    if (policies.length > 0) {
      lines.push('', '*📑 Policy Schedule:*');
      policies.forEach((p, idx) => {
        lines.push(
          `\n*${idx + 1}. Policy ${p.policy_number}* (${p.status.toUpperCase()})`,
          `   • Plan: ${p.plan_name}${p.plan_number ? ` (Table ${p.plan_number})` : ''}`,
          `   • Sum Assured: ${formatINR(p.sum_assured_paise)}`,
          `   • Premium: ${formatINR(p.total_premium_paise)} (${MODE_LABELS[p.premium_mode] || p.premium_mode})`,
          `   • Next Due: *${formatDate(p.next_due_date)}* | Maturity: ${formatDate(p.maturity_date)}`
        );
        if (p.nominee_name) {
          lines.push(`   • Nominee: ${p.nominee_name}${p.nominee_relation ? ` (${p.nominee_relation})` : ''}`);
        }
      });
    } else {
      lines.push('', '_No policies recorded yet._');
    }

    if (loans.length > 0) {
      lines.push('', '*🏦 Active Policy Loans:*');
      loans.forEach((l) => {
        lines.push(`   • Policy ${l.policy_number}: Outstanding *${formatINR(l.outstanding_principal_paise)}*`);
      });
    }

    lines.push(
      '',
      lang === 'hinglish'
        ? 'Kisi bhi correction, nominee update, ya policy seva ke liye sampark karein.'
        : 'Please let us know if you would like to review coverage, update nominee/KYC details, or schedule a portfolio check.',
      '',
      sig
    );

    return {
      title: `LIC Portfolio Summary — ${customer.full_name}`,
      dueDate: '',
      policyId: null,
      message: lines.join('\n'),
    };
  }

  // 3. MATURITY INTIMATION
  if (templateType === 'maturity') {
    const mat =
      maturities.find((m) => String(m.id) === String(selectedMaturityId)) ||
      maturities.find((m) => String(m.policy_id) === String(selectedPolicyId)) ||
      maturities[0] ||
      null;

    const pol = mat
      ? policies.find((p) => p.id === mat.policy_id) || primaryPolicy
      : primaryPolicy;

    const intro =
      lang === 'hinglish'
        ? 'Badhai ho! Aapki LIC policy ki maturity jald aane wali hai. Smooth aur timely bank payout ke liye details aur documents checklist neeche hai:'
        : 'Congratulations! Your LIC policy is approaching maturity. Please review the maturity details and required discharge documents below so we can process your payout smoothly:';

    const lines = [
      '🎉 *LIC POLICY MATURITY INTIMATION*',
      DIVIDER,
      greeting,
      '',
      intro,
      '',
      `📋 *Policy No.:* ${mat?.policy_number || pol?.policy_number || '—'}`,
      `📑 *Plan:* ${mat?.plan_name || pol?.plan_name || '—'}`,
      `📅 *Maturity Date:* *${formatDate(mat?.maturity_date || pol?.maturity_date)}*`,
      `🛡️ *Sum Assured:* ${formatINR(mat?.expected_sum_paise ?? pol?.sum_assured_paise ?? 0)}`,
    ];

    if (mat && mat.estimated_bonus_paise > 0) {
      lines.push(`✨ *Estimated Bonus:* ${formatINR(mat.estimated_bonus_paise)}`);
      lines.push(`💰 *Total Expected Payout:* *${formatINR(mat.total_expected_paise)}*`);
    }

    lines.push(
      '',
      '*📄 Required Documents for LIC Maturity Discharge:*',
      '1. Original LIC Policy Bond',
      '2. Signed Discharge Form (Form 3825) with revenue stamp',
      '3. Cancelled Cheque / Bank Passbook copy (NEFT Mandate)',
      '4. Self-attested PAN Card & Aadhaar Card copy',
      '',
      lang === 'hinglish'
        ? '📞 Documents collection aur LIC branch submission ke liye kripya reply ya call karein.'
        : '📞 Please reply or call us to schedule document pickup and LIC branch submission.',
      '',
      sig
    );

    return {
      title: `Maturity Intimation — Policy ${mat?.policy_number || pol?.policy_number || customer.full_name}`,
      dueDate: mat?.maturity_date || pol?.maturity_date || '',
      policyId: mat?.policy_id || pol?.id || null,
      message: lines.join('\n'),
    };
  }

  // 4. PREMIUM PAYMENT RECEIPT CONFIRMATION
  if (templateType === 'receipt') {
    const rec =
      recentCollections.find((r) => String(r.id) === String(selectedReceiptId)) ||
      recentCollections.find((r) => String(r.policy_id) === String(selectedPolicyId)) ||
      recentCollections[0] ||
      null;

    const intro =
      lang === 'hinglish'
        ? 'Dhanyawad! Aapka LIC premium payment humein safely mil gaya hai. Agency receipt ki details neeche di gayi hain:'
        : 'Thank you! We acknowledge receipt of your LIC premium payment. Please find your payment summary below:';

    const lines = [
      '✅ *LIC PREMIUM PAYMENT ACKNOWLEDGEMENT*',
      DIVIDER,
      greeting,
      '',
      intro,
      '',
    ];

    if (rec) {
      lines.push(
        `🧾 *Receipt No.:* ${rec.receipt_number}`,
        `📅 *Payment Date:* ${formatDate(rec.collection_date)}`,
        `📋 *Policy No.:* ${rec.policy_number}`,
        `📑 *Plan:* ${rec.plan_name}`,
        `🗓️ *For Due Date:* ${formatDate(rec.due_date)}`,
        `💵 *Base Premium:* ${formatINR(rec.premium_paise)}`
      );
      if (rec.late_fee_paise > 0) {
        lines.push(`⚠️ *Late Fee:* ${formatINR(rec.late_fee_paise)}`);
      }
      if (rec.gst_paise > 0) {
        lines.push(`🧾 *GST:* ${formatINR(rec.gst_paise)}`);
      }
      lines.push(
        `💰 *Total Received:* *${formatINR(rec.total_amount_paise)}*`,
        `💳 *Payment Mode:* ${String(rec.payment_mode || '').toUpperCase()}${rec.payment_reference ? ` (Ref: ${rec.payment_reference})` : ''}`
      );
      if (rec.policy_next_due_date) {
        lines.push(`📆 *Updated Next Due Date:* *${formatDate(rec.policy_next_due_date)}*`);
      }
    } else {
      lines.push('_No posted premium receipt found on file for this customer yet._');
    }

    lines.push(
      '',
      '_Note: This is an agency payment acknowledgement. Official LIC digital receipt will be shared once remitted to LIC._',
      '',
      sig
    );

    return {
      title: rec ? `Payment Receipt WhatsApp — ${rec.receipt_number}` : `Payment Receipt WhatsApp — ${customer.full_name}`,
      dueDate: rec?.policy_next_due_date || '',
      policyId: rec?.policy_id || null,
      message: lines.join('\n'),
    };
  }

  return {
    title: `WhatsApp Message — ${customer.full_name}`,
    dueDate: '',
    policyId: null,
    message: `${greeting}\n\n${sig}`,
  };
}
