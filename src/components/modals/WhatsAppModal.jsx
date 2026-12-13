import { useEffect, useMemo, useState } from 'react';
import { Copy, Check, RefreshCw, AlertCircle, ExternalLink, MessageSquareText } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, formatINR, getApiErrorMessage } from '../../utils/format.js';
import { buildWhatsAppUrl, generateLicWhatsAppMessage, normalizeWhatsAppPhone } from '../../utils/whatsapp.js';
import { buildSmsUrl, generateLicSmsMessage, getSmsMetrics } from '../../utils/sms.js';
import { Modal } from '../ui/Modal.jsx';
import { WhatsAppIcon } from '../ui/WhatsAppIcon.jsx';

const TEMPLATES = [
  { id: 'premium_due', label: 'Premium Due Reminder' },
  { id: 'overdue', label: 'Overdue / Urgent Notice' },
  { id: 'portfolio', label: 'Full Customer Portfolio' },
  { id: 'maturity', label: 'Maturity Intimation' },
  { id: 'receipt', label: 'Payment Receipt' },
];

/**
 * Safely renders WhatsApp inline formatting (*bold*, _italic_, `mono`) using React nodes.
 * Zero raw HTML injection.
 */
function renderWhatsAppLine(line, lineIndex) {
  if (!line) return <br key={lineIndex} />;
  const tokens = [];
  const regex = /(\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`)/g;
  let lastIdx = 0;
  let match;
  let partIdx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      tokens.push(line.slice(lastIdx, match.index));
    }
    const raw = match[0];
    const inner = raw.slice(1, -1);
    if (raw.startsWith('*')) {
      tokens.push(
        <strong key={`${lineIndex}-${partIdx++}`} className="font-semibold text-slate-900">
          {inner}
        </strong>
      );
    } else if (raw.startsWith('_')) {
      tokens.push(
        <em key={`${lineIndex}-${partIdx++}`} className="italic text-slate-600">
          {inner}
        </em>
      );
    } else if (raw.startsWith('`')) {
      tokens.push(
        <code
          key={`${lineIndex}-${partIdx++}`}
          className="font-mono text-[11px] bg-black/5 px-1 py-0.5 rounded text-slate-800"
        >
          {inner}
        </code>
      );
    }
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < line.length) {
    tokens.push(line.slice(lastIdx));
  }

  return (
    <div key={lineIndex} className="leading-relaxed break-words">
      {tokens}
    </div>
  );
}

export function WhatsAppModal({
  open,
  onClose,
  customerId,
  initialChannel = 'whatsapp',
  initialPolicyId = 'all',
  initialTemplate = 'premium_due',
  initialReceiptId = '',
  initialMaturityId = '',
  onLogged,
}) {
  const { showToast } = useToast();
  const [context, setContext] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [channel, setChannel] = useState(initialChannel === 'sms' ? 'sms' : 'whatsapp');
  const [templateType, setTemplateType] = useState(initialTemplate);
  const [lang, setLang] = useState('en');
  const [selectedPolicyId, setSelectedPolicyId] = useState(initialPolicyId ? String(initialPolicyId) : 'all');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [messageTitle, setMessageTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [copied, setCopied] = useState(false);
  const [logging, setLogging] = useState(false);

  useEffect(() => {
    if (!open || !customerId) return;
    let active = true;
    setLoading(true);
    setError('');
    setChannel(initialChannel === 'sms' ? 'sms' : 'whatsapp');
    setTemplateType(initialTemplate || 'premium_due');
    setSelectedPolicyId(initialPolicyId ? String(initialPolicyId) : 'all');

    api
      .get(`/notifications/whatsapp-context/customer/${customerId}`)
      .then((res) => {
        if (!active) return;
        const data = res.data.data;
        setContext(data);
        setPhone(data.customer?.phone || '');
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, customerId, initialChannel, initialPolicyId, initialTemplate]);

  // Regenerate formatted LIC WhatsApp or SMS message whenever channel/template/policy/language changes
  useEffect(() => {
    if (!context) return;
    const generator = channel === 'sms' ? generateLicSmsMessage : generateLicWhatsAppMessage;
    const generated = generator({
      templateType,
      lang,
      context,
      selectedPolicyId,
      selectedReceiptId: initialReceiptId,
      selectedMaturityId: initialMaturityId,
    });
    setMessage(generated.message);
    setMessageTitle(generated.title);
    setDueDate(generated.dueDate || '');
  }, [context, channel, templateType, lang, selectedPolicyId, initialReceiptId, initialMaturityId]);

  const isSms = channel === 'sms';
  const countryCode = context?.settings?.countryCode || '91';
  const normalizedPhone = useMemo(() => normalizeWhatsAppPhone(phone, countryCode), [phone, countryCode]);
  const dispatchUrl = useMemo(
    () => (isSms ? buildSmsUrl(phone, message, countryCode) : buildWhatsAppUrl(phone, message, countryCode)),
    [isSms, phone, message, countryCode]
  );
  const smsMetrics = useMemo(() => getSmsMetrics(message), [message]);
  const isPhoneValid = normalizedPhone.length >= 10 && normalizedPhone.length <= 15;

  const logDispatch = async () => {
    if (!context?.customer?.id || !isPhoneValid || !message.trim()) return;
    setLogging(true);
    try {
      await api.post('/notifications/message-log', {
        customerId: context.customer.id,
        policyId: selectedPolicyId && selectedPolicyId !== 'all' ? Number(selectedPolicyId) : null,
        channel,
        recipientPhone: `+${normalizedPhone}`,
        templateType,
        title: messageTitle || `${isSms ? 'SMS' : 'WhatsApp'} Reminder — ${context.customer.full_name}`,
        message: message.trim(),
        dueDate: dueDate || '',
      });
      showToast(`${isSms ? 'SMS' : 'WhatsApp'} reminder logged for ${context.customer.full_name}`);
      if (onLogged) onLogged();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLogging(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      showToast(`Formatted ${isSms ? 'SMS' : 'WhatsApp'} message copied`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy failed — please select and copy the text manually', 'error');
    }
  };

  const handleResetTemplate = () => {
    if (!context) return;
    const generator = isSms ? generateLicSmsMessage : generateLicWhatsAppMessage;
    const generated = generator({
      templateType,
      lang,
      context,
      selectedPolicyId,
      selectedReceiptId: initialReceiptId,
      selectedMaturityId: initialMaturityId,
    });
    setMessage(generated.message);
    showToast(`Restored styled LIC ${isSms ? 'SMS' : 'WhatsApp'} template`);
  };

  const timeNow = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        context
          ? `${isSms ? 'SMS' : 'WhatsApp'} Reminder — ${context.customer.full_name}`
          : 'Customer Reminder Composer'
      }
      subtitle={
        context
          ? `${context.customer.customer_code} · ${context.policies.length} policy(ies) on file · Sends directly via ${isSms ? 'SMS Messages' : 'WhatsApp'}`
          : 'Loading policyholder & LIC policy due details...'
      }
      size="xl"
    >
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Loading policyholder details & LIC due schedule...
        </div>
      ) : error ? (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : context ? (
        <div className="space-y-4">
          {/* Channel Switcher Bar: WhatsApp vs SMS */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setChannel('whatsapp')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  !isSms
                    ? 'bg-[#16a34a] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <WhatsAppIcon className="w-3.5 h-3.5" />
                WhatsApp Message
              </button>
              <button
                type="button"
                onClick={() => setChannel('sms')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  isSms
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquareText className="w-3.5 h-3.5" />
                Text SMS
              </button>
            </div>

            {isSms && (
              <div className="text-xs font-mono text-slate-600">
                {smsMetrics.length} chars · <span className="font-semibold text-slate-900">{smsMetrics.segments} SMS</span> ({smsMetrics.encoding})
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Controls & Editable Message */}
            <div className="lg:col-span-6 space-y-4">
              {/* Recipient Phone & Language */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {isSms ? 'Recipient Mobile (SMS)' : 'WhatsApp Mobile Number'}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className={`w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 ${
                      isSms ? 'focus:ring-blue-600' : 'focus:ring-emerald-600'
                    }`}
                  />
                  <div className="mt-1 flex items-center justify-between text-[11px]">
                    {isPhoneValid ? (
                      <span className={`font-mono ${isSms ? 'text-blue-700' : 'text-emerald-700'}`}>
                        Ready: +{normalizedPhone}
                      </span>
                    ) : (
                      <span className="text-rose-600">Enter a valid 10+ digit mobile number</span>
                    )}
                    {context.customer.alt_phone && (
                      <button
                        type="button"
                        onClick={() =>
                          setPhone(
                            phone === context.customer.phone ? context.customer.alt_phone : context.customer.phone
                          )
                        }
                        className="text-blue-700 hover:underline font-medium"
                      >
                        Switch to {phone === context.customer.phone ? 'Alt Phone' : 'Primary'}
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Language / Tone</label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setLang('en')}
                      className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                        lang === 'en' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setLang('hinglish')}
                      className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                        lang === 'hinglish' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Hinglish
                    </button>
                  </div>
                </div>
              </div>

              {/* Template & Policy Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">LIC Message Format</label>
                  <select
                    value={templateType}
                    onChange={(e) => setTemplateType(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Policy Scope</label>
                  <select
                    value={selectedPolicyId}
                    onChange={(e) => setSelectedPolicyId(e.target.value)}
                    disabled={templateType === 'portfolio'}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-50 disabled:text-slate-400"
                  >
                    <option value="all">
                      All Active / Due Policies ({context.policies.filter((p) => ['active', 'lapsed'].includes(p.status)).length})
                    </option>
                    {context.policies.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.policy_number} — {p.plan_name} ({formatINR(p.total_premium_paise)} · Due {formatDate(p.next_due_date)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Editable Message Textarea */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">
                    {isSms
                      ? 'Editable SMS Text (clean GSM-7 plain text for mobile SMS)'
                      : 'Editable Message (*bold* and _italic_ render on WhatsApp)'}
                  </label>
                  <button
                    type="button"
                    onClick={handleResetTemplate}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Reset
                  </button>
                </div>
                <textarea
                  rows={12}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className={`w-full px-3 py-2.5 text-xs font-mono leading-relaxed border border-slate-300 rounded-lg focus:outline-none focus:ring-2 ${
                    isSms ? 'focus:ring-blue-600' : 'focus:ring-emerald-600'
                  }`}
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : isSms ? 'Copy SMS' : 'Copy Message'}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    Close
                  </button>
                  {isPhoneValid && dispatchUrl ? (
                    <a
                      href={dispatchUrl}
                      target={isSms ? undefined : '_blank'}
                      rel={isSms ? undefined : 'noopener noreferrer'}
                      onClick={logDispatch}
                      className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors shadow-sm ${
                        isSms ? 'bg-blue-700 hover:bg-blue-800' : 'bg-[#16a34a] hover:bg-[#15803d]'
                      }`}
                    >
                      {isSms ? (
                        <MessageSquareText className="w-4 h-4" />
                      ) : (
                        <WhatsAppIcon className="w-4 h-4" />
                      )}
                      {logging ? 'Logging...' : isSms ? 'Send SMS' : 'Send on WhatsApp'}
                      {!isSms && <ExternalLink className="w-3.5 h-3.5 opacity-80" />}
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-400 rounded-lg cursor-not-allowed"
                    >
                      {isSms ? <MessageSquareText className="w-4 h-4" /> : <WhatsAppIcon className="w-4 h-4" />}
                      {isSms ? 'Send SMS' : 'Send on WhatsApp'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Live Channel Preview (WhatsApp Bubble or Native SMS Bubble) */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="text-xs font-medium text-slate-700 mb-1.5 flex items-center justify-between">
                <span>{isSms ? 'Live Mobile SMS Preview' : 'Live WhatsApp Preview'}</span>
                <span className="font-mono text-[11px] text-slate-500">
                  To: {context.customer.full_name} ({isPhoneValid ? `+${normalizedPhone}` : 'Invalid phone'})
                </span>
              </div>

              {isSms ? (
                <div className="flex-1 rounded-xl border border-slate-200 overflow-hidden flex flex-col bg-slate-50">
                  {/* Mobile SMS Header */}
                  <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-blue-600/30 border border-blue-400/30 flex items-center justify-center text-xs font-bold shrink-0">
                        {context.customer.full_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{context.customer.full_name}</div>
                        <div className="text-[11px] text-slate-300 font-mono truncate">
                          Text Message · {isPhoneValid ? `+${normalizedPhone}` : phone || 'No mobile'}
                        </div>
                      </div>
                    </div>
                    <MessageSquareText className="w-4 h-4 text-blue-300 shrink-0" />
                  </div>

                  {/* SMS Bubble Canvas */}
                  <div className="p-4 flex-1 overflow-y-auto max-h-[410px] flex flex-col items-end justify-between">
                    <div className="w-full max-w-[94%] bg-blue-600 text-white rounded-2xl rounded-br-sm px-4 py-3 shadow-sm text-[12.5px] leading-relaxed whitespace-pre-wrap break-words">
                      {message}
                    </div>
                    <div className="mt-2 w-full flex items-center justify-between text-[10px] text-slate-500 font-mono pt-2 border-t border-slate-200/80">
                      <span>{smsMetrics.length} chars · {smsMetrics.segments} SMS part(s)</span>
                      <span>SMS · {timeNow}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 rounded-xl border border-slate-200 overflow-hidden flex flex-col bg-[#efeae2]">
                  {/* WhatsApp Header Bar */}
                  <div className="bg-[#075e54] text-white px-4 py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-xs font-bold shrink-0">
                        {context.customer.full_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{context.customer.full_name}</div>
                        <div className="text-[11px] text-emerald-100 font-mono truncate">
                          {isPhoneValid ? `+${normalizedPhone}` : phone || 'No mobile'}
                        </div>
                      </div>
                    </div>
                    <WhatsAppIcon className="w-4 h-4 text-emerald-200 shrink-0" />
                  </div>

                  {/* Chat Canvas & Outgoing Message Bubble */}
                  <div className="p-4 flex-1 overflow-y-auto max-h-[410px] flex flex-col items-end">
                    <div className="w-full max-w-[96%] bg-[#dcf8c6] text-slate-900 rounded-xl rounded-tr-none px-3.5 py-2.5 shadow-sm border border-[#c6e9af] text-[12.5px]">
                      <div className="space-y-0.5">
                        {message.split('\n').map((line, i) => renderWhatsAppLine(line, i))}
                      </div>
                      <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-slate-500 font-mono">
                        <span>{timeNow}</span>
                        <span className="text-sky-600 font-bold">✓✓</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
