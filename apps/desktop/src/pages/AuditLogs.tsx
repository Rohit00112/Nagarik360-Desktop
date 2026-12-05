import React, { useState, useEffect } from 'react';
import { Search, RefreshCw, FileText, ShieldCheck } from 'lucide-react';
import { AuditLog } from '../lib/types';
import { fetchAuditLogs, verifyAuditChain } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';

export const AuditLogs: React.FC = () => {
  const { language, t, formatNum } = useLanguage();
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [chainStatus, setChainStatus] = useState<{ valid: boolean; verified_count: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');

  const loadData = async () => {
    setLoading(true);
    const data = await fetchAuditLogs();
    setLogs(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const formatAction = (action: string) => {
    switch (action.toUpperCase()) {
      case 'REGISTER_ENTRY_CREATED':
        return { label: language === 'ne' ? 'नयाँ दर्ता' : 'New Registration', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
      case 'REGISTER_ENTRY_UPDATED':
        return { label: language === 'ne' ? 'विवरण अद्यावधिक' : 'Entry Updated', color: 'bg-blue-50 text-blue-800 border-blue-200' };
      case 'FOLLOWUP_LOGGED':
        return { label: language === 'ne' ? 'फलो-अप चरण' : 'Follow-up Logged', color: 'bg-amber-50 text-amber-800 border-amber-200' };
      case 'CORRECTION_REQUESTED':
        return { label: language === 'ne' ? 'संशोधन अनुरोध' : 'Correction Requested', color: 'bg-amber-50 text-amber-900 border-amber-300' };
      case 'CORRECTION_APPROVED':
        return { label: language === 'ne' ? 'संशोधन स्वीकृत' : 'Correction Approved', color: 'bg-emerald-50 text-emerald-800 border-emerald-300' };
      case 'CORRECTION_REJECTED':
        return { label: language === 'ne' ? 'संशोधन अस्वीकृत' : 'Correction Rejected', color: 'bg-rose-50 text-rose-800 border-rose-200' };
      case 'CORRECTION_APPLIED':
        return { label: language === 'ne' ? 'स्वीकृत संशोधन लागू' : 'Correction Applied', color: 'bg-police-50 text-police-900 border-police-300' };
      case 'GRIEVANCE_CREATED':
        return { label: language === 'ne' ? 'गुनासो दर्ता' : 'Grievance Logged', color: 'bg-amber-50 text-amber-900 border-amber-200' };
      case 'GRIEVANCE_UPDATED':
        return { label: language === 'ne' ? 'गुनासो सम्बोधन' : 'Grievance Updated', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
      case 'FILE_UPLOADED':
        return { label: language === 'ne' ? 'कागजात अपलोड' : 'File Uploaded', color: 'bg-police-50 text-police-800 border-police-200' };
      case 'DEPARTMENT_CREATED':
      case 'DEPARTMENT_UPDATED':
        return { label: language === 'ne' ? 'शाखा व्यवस्थापन' : 'Branch Updated', color: 'bg-police-50 text-police-800 border-police-200' };
      case 'USER_PERMISSIONS_UPDATED':
      case 'OFFICER_CREATED':
        return { label: language === 'ne' ? 'कर्मचारी अधिकार' : 'User Access', color: 'bg-police-50 text-police-900 border-police-300' };
      case 'LOGIN':
        return { label: language === 'ne' ? 'प्रणाली प्रवेश' : 'System Login', color: 'bg-zinc-100 text-zinc-800 border-zinc-300' };
      case 'CLOUD_SYNC_EXECUTED':
        return { label: language === 'ne' ? 'क्लाउड सिङ्क / ब्याकअप' : 'Cloud Sync & Backup', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
      case 'CLOUD_BACKUP_CONFIG_UPDATED':
        return { label: language === 'ne' ? 'क्लाउड ब्याकअप सेटिङ' : 'Backup Configuration', color: 'bg-police-50 text-police-800 border-police-200' };
      case 'LOCAL_BACKUP_CREATED':
        return { label: language === 'ne' ? 'स्थानीय ब्याकअप निर्माण' : 'Local Backup Created', color: 'bg-blue-50 text-blue-800 border-blue-200' };
      case 'LOCAL_BACKUP_RESTORED':
        return { label: language === 'ne' ? 'ब्याकअप पुनःस्थापना' : 'Backup Restored', color: 'bg-amber-50 text-amber-900 border-amber-300' };
      case 'PASSWORD_CHANGED':
        return { label: language === 'ne' ? 'पासवर्ड परिवर्तन' : 'Password Changed', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
      case 'OFFICER_PASSWORD_RESET':
        return { label: language === 'ne' ? 'पासवर्ड रिसेट' : 'Password Reset', color: 'bg-amber-50 text-amber-900 border-amber-300' };
      case 'LOGIN_LOCKOUT':
        return { label: language === 'ne' ? 'प्रवेश अस्थायी लक' : 'Account Lockout', color: 'bg-rose-50 text-rose-800 border-rose-200' };
      case 'STATION_CONFIG_UPDATED':
        return { label: language === 'ne' ? 'डेस्क सेटिङ अद्यावधिक' : 'Station Config Saved', color: 'bg-police-50 text-police-900 border-police-200' };
      default:
        return { label: action.replace(/_/g, ' '), color: 'bg-zinc-100 text-zinc-800 border-zinc-300' };
    }
  };

  const formatRole = (role: string) => {
    switch (role) {
      case 'super_admin':
        return language === 'ne' ? 'प्रमुख प्रशासक / IT' : 'Admin / IT';
      case 'office_chief':
        return language === 'ne' ? 'कार्यालय प्रमुख' : 'Office Chief';
      case 'grievance_officer':
        return language === 'ne' ? 'गुनासो सुन्ने अधिकारी' : 'Grievance Officer';
      case 'reception_staff':
        return language === 'ne' ? 'सहायता कक्ष अधिकृत' : 'Reception Officer';
      case 'department_head':
        return language === 'ne' ? 'शाखा प्रमुख' : 'Department Head';
      case 'department_officer':
        return language === 'ne' ? 'अनुसन्धान अधिकृत' : 'Investigating Officer';
      case 'taluk_monitor':
        return language === 'ne' ? 'तालुक मनिटर' : 'Taluk Monitor';
      default:
        return role.replace(/_/g, ' ');
    }
  };

  const formatEntity = (log: AuditLog) => {
    const details = typeof log.details === 'object' && log.details !== null ? log.details : {};
    const sn = details.sn;

    if (log.entity_type === 'visitor_register' || log.entity_type === 'visitor') {
      return sn ? (language === 'ne' ? `दर्ता क्र.सं. ${formatNum(sn)}` : `Ledger #${sn}`) : (language === 'ne' ? 'नागरिक दर्ता किताब' : 'Visitor Register');
    }
    if (log.entity_type === 'correction_request') return language === 'ne' ? 'संशोधन स्वीकृति' : 'Correction Request';
    if (log.entity_type === 'grievance') return language === 'ne' ? 'गुनासो अभिलेख' : 'Grievance';
    if (log.entity_type === 'department') return language === 'ne' ? 'शाखा संरचना' : 'Department';
    if (log.entity_type === 'office') return language === 'ne' ? 'कार्यालय इकाई' : 'Office Unit';
    if (log.entity_type === 'user') return language === 'ne' ? 'प्रयोगकर्ता खाता' : 'User Account';
    return language === 'ne' ? 'अभिलेख' : 'Record';
  };

  const formatDetails = (log: AuditLog) => {
    let details: Record<string, any> = {};
    if (typeof log.details === 'object' && log.details !== null) details = log.details;
    const labelMap: Record<string, { ne: string; en: string }> = {
      sn: { ne: 'क्र.सं.', en: 'S.N.' },
      visitor_name: { ne: 'सेवाग्राही', en: 'Citizen' },
      work_status: { ne: 'स्थिति', en: 'Status' },
      outcome_category: { ne: 'परिणाम', en: 'Outcome' },
      concerned_department: { ne: 'शाखा', en: 'Branch' },
      reason: { ne: 'कारण', en: 'Reason' },
      decision: { ne: 'निर्णय', en: 'Decision' },
      stage_name: { ne: 'चरण', en: 'Stage' },
      filename: { ne: 'फाइल', en: 'File' },
      original_filename: { ne: 'फाइल', en: 'File' },
      grievance_code: { ne: 'गुनासो नं.', en: 'Grievance No.' },
      feedback_code: { ne: 'प्रतिक्रिया नं.', en: 'Feedback No.' },
      validity_status: { ne: 'वैधता', en: 'Validity' },
      work_progress_pct: { ne: 'प्रगति %', en: 'Progress %' },
      username: { ne: 'प्रयोगकर्ता', en: 'User' },
      role: { ne: 'भूमिका', en: 'Role' },
      name_ne: { ne: 'नाम', en: 'Name' },
      status: { ne: 'स्थिति', en: 'Status' },
    };
    const keys = Object.keys(details).filter(
      (k) =>
        k !== 'id' &&
        !k.endsWith('_id') &&
        !k.includes('password') &&
        details[k] !== null &&
        details[k] !== undefined &&
        details[k] !== ''
    );
    if (keys.length === 0) return '-';
    return keys
      .slice(0, 4)
      .map((k) => {
        const label = labelMap[k]?.[language] || k.replace(/_/g, ' ');
        const rawVal = details[k];
        const val =
          typeof rawVal === 'object'
            ? Array.isArray(rawVal)
              ? rawVal.join(', ')
              : Object.keys(rawVal).map((sub) => labelMap[sub]?.[language] || sub.replace(/_/g, ' ')).join(', ')
            : String(rawVal);
        return `${label}: ${val}`;
      })
      .join(' | ');
  };

  const filteredLogs = logs.filter((l) => {
    const matchesAction =
      actionFilter === 'all' ||
      (actionFilter === 'create' && l.action.includes('CREATE')) ||
      (actionFilter === 'correction' && l.action.includes('CORRECTION')) ||
      (actionFilter === 'grievance' && l.action.includes('GRIEVANCE')) ||
      (actionFilter === 'login' && l.action.includes('LOGIN'));

    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !searchQuery ||
      l.username.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      JSON.stringify(l.details || '').toLowerCase().includes(q);

    return matchesAction && matchesSearch;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5 font-sans">
      <div className="pb-3 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-police-950 tracking-tight flex items-center gap-2">
            <FileText className="w-4 h-4 text-police-700" aria-hidden="true" />
            <span>{language === 'ne' ? 'प्रणाली कार्यसम्पादन अडिट अभिलेख' : 'System Audit Trail'}</span>
          </h1>
          <p className="text-xs text-zinc-600 mt-0.5">
            {language === 'ne'
              ? 'दर्ता, संशोधन स्वीकृति, गुनासो, फाइल अपलोड र अधिकार परिवर्तनहरूको अपरिवर्तनीय अभिलेख'
              : 'Immutable record of registrations, approved corrections, grievances, uploads, and access changes'}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {chainStatus && (
            <span
              className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                chainStatus.valid
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-crimson-50 text-crimson-800 border-crimson-200'
              }`}
            >
              {chainStatus.valid
                ? language === 'ne'
                  ? `प्रमाणीकृत (${formatNum(chainStatus.verified_count)} प्रविष्टि)`
                  : `Chain Verified (${chainStatus.verified_count} entries)`
                : language === 'ne'
                ? 'श्रृंखला अमान्य फेला पर्यो'
                : 'Chain Integrity Mismatch'}
            </span>
          )}
          <button
            type="button"
            disabled={verifying}
            onClick={async () => {
              setVerifying(true);
              try {
                const res = await verifyAuditChain();
                setChainStatus({ valid: res.valid, verified_count: res.verified_count });
                showToast(
                  res.valid
                    ? language === 'ne'
                      ? `अडिट अभिलेख अखण्डता प्रमाणित भयो (${formatNum(res.verified_count)} प्रविष्टि)।`
                      : `Audit chain integrity verified (${res.verified_count} entries).`
                    : language === 'ne'
                    ? 'अडिट अभिलेखमा हेरफेर वा त्रुटि देखियो।'
                    : 'Audit chain integrity verification failed.',
                  res.valid ? 'success' : 'error'
                );
              } catch (err: any) {
                showToast(err.message || 'Verification failed', 'error');
              } finally {
                setVerifying(false);
              }
            }}
            className="px-3 py-1.5 text-police-900 bg-police-50 hover:bg-police-100 border border-police-300 rounded transition flex items-center gap-1.5 text-xs font-semibold"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-police-700" aria-hidden="true" />
            <span>
              {verifying
                ? language === 'ne'
                  ? 'जाँच हुँदै...'
                  : 'Verifying...'
                : language === 'ne'
                ? 'अखण्डता जाँच'
                : 'Verify Integrity'}
            </span>
          </button>
          <button
            type="button"
            onClick={loadData}
            className="px-3 py-1.5 text-zinc-700 hover:text-zinc-900 bg-white border border-zinc-300 rounded transition flex items-center gap-1.5 text-xs font-medium"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t('action_refresh')}</span>
          </button>
        </div>
      </div>

      <div className="bg-white p-3 rounded-lg border border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
          {[
            { id: 'all', ne: `सबै (${formatNum(logs.length)})`, en: `All (${logs.length})` },
            { id: 'create', ne: 'नयाँ दर्ता', en: 'Registrations' },
            { id: 'correction', ne: 'संशोधन स्वीकृति', en: 'Corrections' },
            { id: 'grievance', ne: 'गुनासो', en: 'Grievances' },
            { id: 'login', ne: 'प्रणाली प्रवेश', en: 'Logins' },
          ].map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setActionFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md transition font-semibold ${
                actionFilter === tab.id
                  ? 'bg-police-700 text-white font-bold shadow-xs'
                  : 'text-police-900 hover:bg-police-100 bg-police-50 border border-police-200'
              }`}
            >
              {language === 'ne' ? tab.ne : tab.en}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" aria-hidden="true" />
          <input
            type="text"
            aria-label={language === 'ne' ? 'अडिट खोज्नुहोस्' : 'Search audit logs'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={language === 'ne' ? 'प्रयोगकर्ता वा विवरण खोज्नुहोस्...' : 'Search user or details...'}
            className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-zinc-300 rounded text-zinc-900"
          />
        </div>
      </div>

      <div className="bg-white rounded-lg border border-police-200 shadow-xs overflow-hidden relative">
        <div className="overflow-x-auto relative">
          <table className="w-full text-left text-xs border-collapse relative z-10 bg-transparent">
            <thead className="bg-police-100 text-police-950 font-bold border-b border-police-200">
              <tr>
                <th className="py-2.5 px-3 w-36 whitespace-nowrap">{language === 'ne' ? 'दर्ता समय' : 'Date & Time'}</th>
                <th className="py-2.5 px-3 w-32 whitespace-nowrap">{language === 'ne' ? 'कर्मचारी' : 'Staff'}</th>
                <th className="py-2.5 px-3 w-36 whitespace-nowrap">{language === 'ne' ? 'पद / भूमिका' : 'Role'}</th>
                <th className="py-2.5 px-3 w-36 whitespace-nowrap">{language === 'ne' ? 'सम्पादित कार्य' : 'Action'}</th>
                <th className="py-2.5 px-3 w-36 whitespace-nowrap">{language === 'ne' ? 'सम्बन्धित अभिलेख' : 'Entity'}</th>
                <th className="py-2.5 px-3 min-w-[260px]">{language === 'ne' ? 'कार्य विवरण' : 'Activity Summary'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-600">
                    <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-police-700" aria-hidden="true" />
                    {language === 'ne' ? 'अभिलेख लोड हुँदैछ...' : 'Loading activity log...'}
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-600">
                    {language === 'ne' ? 'कुनै अभिलेख फेला परेन।' : 'No activity records found.'}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const actionMeta = formatAction(log.action);
                  const logDate = new Date(log.created_at);
                  return (
                    <tr key={log.id} className="hover:bg-police-50/40 transition">
                      <td className="py-2 px-3 text-zinc-700 text-xs whitespace-nowrap">
                        <div className="font-medium text-zinc-900 nepali-date">{logDate.toLocaleDateString()}</div>
                        <div className="text-[11px] text-zinc-600 font-mono">
                          {logDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td className="py-2 px-3 font-semibold text-zinc-900 whitespace-nowrap">{log.username}</td>
                      <td className="py-2 px-3 text-zinc-700 whitespace-nowrap text-xs">{formatRole(log.user_role)}</td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${actionMeta.color}`}>
                          {actionMeta.label}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-medium text-zinc-900 whitespace-nowrap text-xs">{formatEntity(log)}</td>
                      <td className="py-2 px-3 text-zinc-700 text-xs leading-relaxed">{formatDetails(log)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
