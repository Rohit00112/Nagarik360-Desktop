import React, { useState, useEffect } from 'react';
import { Search, RefreshCw, Calendar, UserCheck, Shield, FileText, CheckCircle2 } from 'lucide-react';
import { AuditLog } from '../lib/types';
import { fetchAuditLogs } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';

export const AuditLogs: React.FC = () => {
  const { language, t, formatNum, formatDate } = useLanguage();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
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

  // Format Action to clean, human-friendly administrative text & badge
  const formatAction = (action: string) => {
    switch (action.toUpperCase()) {
      case 'REGISTER_ENTRY_CREATED':
        return {
          label: language === 'ne' ? 'नयाँ दर्ता' : 'New Registration',
          color: 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
        };
      case 'REGISTER_ENTRY_UPDATED':
        return {
          label: language === 'ne' ? 'विवरण अद्यावधिक' : 'Entry Updated',
          color: 'bg-blue-50 text-blue-700 border-blue-200/60'
        };
      case 'CHECKOUT':
      case 'VISITOR_CHECKOUT':
        return {
          label: language === 'ne' ? 'प्रस्थान दर्ता' : 'Visitor Checkout',
          color: 'bg-amber-50 text-amber-700 border-amber-200/60'
        };
      case 'LOGIN':
      case 'USER_LOGIN':
        return {
          label: language === 'ne' ? 'प्रणाली प्रवेश' : 'System Login',
          color: 'bg-zinc-100 text-zinc-700 border-zinc-200'
        };
      case 'CASE_ASSIGNED':
        return {
          label: language === 'ne' ? 'शाखा बाँडफाँड' : 'Case Assigned',
          color: 'bg-indigo-50 text-indigo-700 border-indigo-200/60'
        };
      default:
        return {
          label: action.replace(/_/g, ' '),
          color: 'bg-zinc-100 text-zinc-700 border-zinc-200'
        };
    }
  };

  // Format Role to professional rank title
  const formatRole = (role: string) => {
    switch (role) {
      case 'super_admin':
        return language === 'ne' ? 'प्रमुख प्रशासक' : 'Administrator';
      case 'reception_staff':
        return language === 'ne' ? 'सहायता कक्ष अधिकृत' : 'Reception Officer';
      case 'department_head':
        return language === 'ne' ? 'शाखा प्रमुख' : 'Department Head';
      case 'department_officer':
        return language === 'ne' ? 'अनुसन्धान अधिकृत' : 'Investigating Officer';
      default:
        return role.replace(/_/g, ' ');
    }
  };

  // Format Entity: Never show raw database UUIDs to end-users!
  const formatEntity = (log: AuditLog) => {
    const details = typeof log.details === 'object' && log.details !== null ? log.details : {};
    const sn = details.sn;

    if (log.entity_type === 'visitor_register' || log.entity_type === 'visitor') {
      if (sn) {
        return language === 'ne' ? `दर्ता क्र.सं. ${formatNum(sn)}` : `Ledger Entry #${sn}`;
      }
      return language === 'ne' ? 'नागरिक दर्ता किताब' : 'Visitor Register';
    }

    if (log.entity_type === 'user' || log.entity_type === 'auth') {
      return language === 'ne' ? 'प्रयोगकर्ता खाता' : 'User Account';
    }

    if (log.entity_type === 'case_request') {
      return language === 'ne' ? 'उजुरी केस फाइल' : 'Case Complaint';
    }

    return language === 'ne' ? 'दर्ता अभिलेख' : 'Log Record';
  };

  // Format Details: Parse JSON into clear human-readable Nepali/English sentences
  const formatDetails = (log: AuditLog) => {
    let details: Record<string, any> = {};
    if (typeof log.details === 'object' && log.details !== null) {
      details = log.details;
    } else if (typeof log.details === 'string') {
      try {
        details = JSON.parse(log.details);
      } catch {
        return log.details;
      }
    }

    const action = log.action.toUpperCase();

    if (action === 'LOGIN') {
      return language === 'ne' 
        ? `सफलतापूर्वक प्रणालीमा प्रवेश भएको (${details.email || log.username})` 
        : `Successful workstation login (${details.email || log.username})`;
    }

    if (action === 'REGISTER_ENTRY_CREATED') {
      const parts = [];
      if (details.visitor_name) parts.push(`${language === 'ne' ? 'सेवाग्राही' : 'Citizen'}: ${details.visitor_name}`);
      if (details.mobile) parts.push(`${language === 'ne' ? 'सम्पर्क' : 'Phone'}: ${formatNum(details.mobile)}`);
      if (details.status) parts.push(`${language === 'ne' ? 'स्थिति' : 'Status'}: ${details.status}`);
      return parts.length > 0 ? parts.join(' | ') : (language === 'ne' ? 'नयाँ सेवाग्राही प्रविष्टि सुरक्षित' : 'New visitor entry registered');
    }

    if (action === 'REGISTER_ENTRY_UPDATED') {
      const parts = [];
      if (details.status) parts.push(`${language === 'ne' ? 'स्थिति परिवर्तन' : 'Status'}: ${details.status}`);
      if (details.departure_time) parts.push(`${language === 'ne' ? 'प्रस्थान' : 'Departed'}: ${details.departure_time}`);
      if (details.reason && details.reason !== '-') parts.push(`${language === 'ne' ? 'कारण' : 'Reason'}: ${details.reason}`);
      return parts.length > 0 ? parts.join(' | ') : (language === 'ne' ? 'विवरण अद्यावधिक गरिएको' : 'Record updated');
    }

    // Generic formatting for any other details
    const keys = Object.keys(details).filter(k => k !== 'id' && !k.includes('password'));
    if (keys.length > 0) {
      return keys.slice(0, 3).map(k => `${k}: ${details[k]}`).join(', ');
    }

    return '-';
  };

  // Format Host / Workstation into human-readable office location
  const formatHost = (log: AuditLog) => {
    const raw = log.ip_address || log.workstation_name || '';
    if (raw === '127.0.0.1' || raw === 'localhost' || raw.includes('::1') || !raw) {
      return language === 'ne' ? 'सहायता कक्ष (डेस्क १)' : 'Citizen Desk (Desk 1)';
    }
    return raw;
  };

  const filteredLogs = logs.filter(l => {
    const matchesAction = actionFilter === 'all' || 
      (actionFilter === 'create' && l.action.includes('CREATE')) ||
      (actionFilter === 'update' && l.action.includes('UPDATE')) ||
      (actionFilter === 'login' && l.action.includes('LOGIN'));

    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = !searchQuery ||
      l.username.toLowerCase().includes(searchLower) ||
      l.action.toLowerCase().includes(searchLower) ||
      JSON.stringify(l.details || '').toLowerCase().includes(searchLower);

    return matchesAction && matchesSearch;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5 font-sans">
      {/* Header */}
      <div className="pb-3 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight flex items-center gap-2">
            <FileText className="w-4 h-4 text-zinc-700" />
            <span>{language === 'ne' ? 'प्रणाली कार्यसम्पादन अभिलेख (System Activity Log)' : 'System Activity Log'}</span>
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {language === 'ne' 
              ? 'प्रणालीमा भएका सेवाग्राही दर्ता, प्रविष्टि सम्पादन, प्रस्थान र लगइन सम्बन्धी आधिकारिक अभिलेख' 
              : 'Official audit record of visitor registrations, updates, departures, and authorized staff activity'}
          </p>
        </div>

        <button
          onClick={loadData}
          className="p-1.5 text-zinc-600 hover:text-zinc-900 bg-white border border-zinc-200 rounded transition flex items-center gap-1.5 self-start sm:self-auto text-xs font-medium"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t('action_refresh')}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 rounded-lg border border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {/* Quick Action Filter Pills */}
        <div className="flex items-center gap-1.5 text-xs font-medium overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setActionFilter('all')}
            className={`px-3 py-1.5 rounded-md transition font-semibold ${
              actionFilter === 'all'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'text-police-900 hover:bg-police-100 bg-police-50 border border-police-200'
            }`}
          >
            {t('tab_all')} ({formatNum(logs.length)})
          </button>
          <button
            onClick={() => setActionFilter('create')}
            className={`px-3 py-1.5 rounded-md transition font-semibold ${
              actionFilter === 'create'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'text-police-900 hover:bg-police-100 bg-police-50 border border-police-200'
            }`}
          >
            {language === 'ne' ? 'नयाँ दर्ता' : 'Registrations'}
          </button>
          <button
            onClick={() => setActionFilter('update')}
            className={`px-3 py-1.5 rounded-md transition font-semibold ${
              actionFilter === 'update'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'text-police-900 hover:bg-police-100 bg-police-50 border border-police-200'
            }`}
          >
            {language === 'ne' ? 'सम्पादन / अद्यावधिक' : 'Updates'}
          </button>
          <button
            onClick={() => setActionFilter('login')}
            className={`px-3 py-1.5 rounded-md transition font-semibold ${
              actionFilter === 'login'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'text-police-900 hover:bg-police-100 bg-police-50 border border-police-200'
            }`}
          >
            {language === 'ne' ? 'प्रणाली प्रवेश' : 'Logins'}
          </button>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={language === 'ne' ? 'प्रयोगकर्ता वा विवरण खोज्नुहोस्...' : 'Search user or details...'}
            className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-zinc-200 rounded outline-none focus:border-zinc-400 text-zinc-900"
          />
        </div>
      </div>

      {/* Table with Security Watermark */}
      <div className="bg-white rounded-lg border border-police-200/90 shadow-xs overflow-hidden relative">
        <div className="overflow-x-auto relative min-h-[360px]">
          {/* Subtle Nepal Police Security Watermark over table ("not that dark, only lightly") */}
          <div 
            className="absolute inset-0 pointer-events-none select-none flex items-center justify-center z-0 overflow-hidden"
            aria-hidden="true"
          >
            <img 
              src="/logo.png" 
              alt="Nepal Police Table Watermark" 
              className="w-80 h-80 max-w-[50vw] max-h-[50vh] object-contain opacity-[0.055] pointer-events-none"
            />
          </div>

          <table className="w-full text-left text-xs border-collapse relative z-10 bg-transparent">
            <thead className="bg-police-100/90 text-police-950 font-bold border-b border-police-200">
              <tr>
                <th className="py-2.5 px-3 w-36 whitespace-nowrap">{language === 'ne' ? 'दर्ता समय' : 'Date & Time'}</th>
                <th className="py-2.5 px-3 w-32 whitespace-nowrap">{language === 'ne' ? 'कर्मचारी (User)' : 'Staff Member'}</th>
                <th className="py-2.5 px-3 w-32 whitespace-nowrap">{language === 'ne' ? 'पद / भूमिका' : 'Role'}</th>
                <th className="py-2.5 px-3 w-32 whitespace-nowrap">{language === 'ne' ? 'सम्पादित कार्य' : 'Action Performed'}</th>
                <th className="py-2.5 px-3 w-36 whitespace-nowrap">{language === 'ne' ? 'सम्बन्धित खाता / पाना' : 'Record Reference'}</th>
                <th className="py-2.5 px-3 min-w-[240px]">{language === 'ne' ? 'कार्य विवरण' : 'Activity Summary'}</th>
                <th className="py-2.5 px-3 w-36 whitespace-nowrap">{language === 'ne' ? 'कार्यस्थल (Workstation)' : 'Workstation'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-400">
                    <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-zinc-500" />
                    {language === 'ne' ? 'अभिलेख लोड हुँदैछ...' : 'Loading activity log...'}
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-400">
                    {language === 'ne' ? 'कुनै अभिलेख फेला परेन।' : 'No activity records found.'}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const actionMeta = formatAction(log.action);
                  const logDate = new Date(log.created_at);
                  const formattedTime = logDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  const formattedDate = logDate.toLocaleDateString();

                  return (
                    <tr key={log.id} className="hover:bg-zinc-50 transition">
                      <td className="py-2 px-3 text-zinc-600 text-xs whitespace-nowrap">
                        <div className="font-medium text-zinc-900 nepali-date">{formattedDate}</div>
                        <div className="text-[11px] text-zinc-400 font-mono">{formattedTime}</div>
                      </td>
                      <td className="py-2 px-3 font-semibold text-zinc-900 whitespace-nowrap">
                        {log.username}
                      </td>
                      <td className="py-2 px-3 text-zinc-600 whitespace-nowrap text-xs">
                        {formatRole(log.user_role)}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${actionMeta.color}`}>
                          {actionMeta.label}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-medium text-zinc-800 whitespace-nowrap text-xs">
                        {formatEntity(log)}
                      </td>
                      <td className="py-2 px-3 text-zinc-700 text-xs leading-relaxed font-normal">
                        {formatDetails(log)}
                      </td>
                      <td className="py-2 px-3 text-zinc-500 text-xs whitespace-nowrap">
                        {formatHost(log)}
                      </td>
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
