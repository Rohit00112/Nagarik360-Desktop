import React, { useState, useEffect } from 'react';
import { FileCheck2, RefreshCw, CheckCircle2, XCircle, ShieldCheck, ArrowRight } from 'lucide-react';
import { CorrectionRequest } from '../lib/types';
import { fetchCorrections, reviewCorrectionRequest, applyCorrectionRequest } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const Corrections: React.FC = () => {
  const { language, t, formatNum } = useLanguage();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canApprove = hasPermission('can_approve_correction');
  const canApply = hasPermission('can_apply_approved_correction');

  const [corrections, setCorrections] = useState<CorrectionRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [actionId, setActionId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    const list = await fetchCorrections(statusFilter);
    setCorrections(list);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleReview = async (id: string, decision: 'approved' | 'rejected') => {
    setActionId(id);
    try {
      await reviewCorrectionRequest(id, decision, remarksMap[id] || undefined);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleApply = async (id: string) => {
    setActionId(id);
    try {
      await applyCorrectionRequest(id, remarksMap[id] || undefined);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setActionId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'applied':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            {language === 'ne' ? 'स्वीकृत र लागू भएको' : 'Approved & Applied'}
          </span>
        );
      case 'approved':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-police-50 text-police-900 border border-police-200">
            {language === 'ne' ? 'स्वीकृत (लागू हुन बाँकी)' : 'Approved (Ready for IT Apply)'}
          </span>
        );
      case 'rejected':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200">
            {language === 'ne' ? 'अस्वीकृत' : 'Rejected'}
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            {language === 'ne' ? 'स्वीकृतिको प्रतीक्षामा' : 'Pending Approval'}
          </span>
        );
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5 font-sans">
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-police-950 tracking-tight flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-police-700" aria-hidden="true" />
            <span>
              {language === 'ne'
                ? 'लक भएको दर्ता संशोधन तथा स्वीकृति प्रणाली'
                : 'Authority-Approved Correction Workflow'}
            </span>
          </h1>
          <p className="text-xs text-zinc-600 mt-0.5">
            {language === 'ne'
              ? '१ दिन अवधि समाप्त भएका दर्ता विवरणमा कार्यालय प्रमुखको स्वीकृति र कारण सहित मात्र IT/प्रशासकद्वारा अन्तिम संशोधन'
              : 'Locked entries older than 1 day require Office Chief approval and documented reason before IT/Admin finalizes edits'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          className="px-3 py-1.5 text-zinc-700 hover:text-zinc-900 bg-white border border-zinc-300 rounded-md text-xs font-medium flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t('action_refresh')}</span>
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {[
          { id: 'all', ne: 'सबै अनुरोध', en: 'All Requests' },
          { id: 'pending', ne: 'स्वीकृति बाँकी', en: 'Pending Approval' },
          { id: 'approved', ne: 'लागू हुन बाँकी (IT)', en: 'Approved (Ready to Apply)' },
          { id: 'applied', ne: 'लागू भइसकेका', en: 'Applied' },
          { id: 'rejected', ne: 'अस्वीकृत', en: 'Rejected' },
        ].map((tab) => (
          <button
            type="button"
            key={tab.id}
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3 py-1.5 rounded-md font-semibold transition ${
              statusFilter === tab.id
                ? 'bg-police-700 text-white shadow-xs'
                : 'bg-white border border-police-200 text-police-900 hover:bg-police-50'
            }`}
          >
            {language === 'ne' ? tab.ne : tab.en}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-lg border border-zinc-200 py-12 text-center text-xs text-zinc-600">
          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-police-700" aria-hidden="true" />
          {language === 'ne' ? 'संशोधन अनुरोधहरू लोड हुँदैछन्...' : 'Loading correction requests...'}
        </div>
      ) : corrections.length === 0 ? (
        <div className="bg-white rounded-lg border border-zinc-200 py-12 text-center space-y-1.5">
          <ShieldCheck className="w-6 h-6 text-zinc-500 mx-auto" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-zinc-800">
            {language === 'ne' ? 'कुनै संशोधन अनुरोध भेटिएन' : 'No correction requests found'}
          </h2>
          <p className="text-xs text-zinc-600">
            {language === 'ne'
              ? 'नागरिक दर्ता पुस्तिकामा लक भएको रेकर्डबाट संशोधन अनुरोध पठाएपछि यहाँ देखिन्छ।'
              : 'Correction requests submitted on locked visitor entries will appear here for approval.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {corrections.map((c) => (
            <div key={c.id} className="bg-white rounded-lg border border-police-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-100">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-police-50 text-police-900 border border-police-200">
                    {language === 'ne' ? `क्र.सं. ${formatNum(c.visitor_sn || '-')}` : `S.N. ${c.visitor_sn || '-'}`}
                  </span>
                  <span className="text-sm font-bold text-zinc-900">{c.visitor_name}</span>
                  {c.office_name && (
                    <span className="text-[11px] text-zinc-600">({c.office_name})</span>
                  )}
                </div>
                {getStatusBadge(c.status)}
              </div>

              {/* Reason */}
              <div className="p-2.5 bg-zinc-50 border border-zinc-200 rounded text-xs">
                <span className="font-bold text-zinc-900">
                  {language === 'ne' ? 'संशोधनको कारण: ' : 'Reason for Change: '}
                </span>
                <span className="text-zinc-800">{c.reason}</span>
                <div className="text-[11px] text-zinc-600 mt-1">
                  {language === 'ne' ? 'अनुरोधकर्ता:' : 'Requested by:'} <strong>{c.requested_by_name}</strong> ({c.requested_by_role})
                </div>
              </div>

              {/* Diff Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-zinc-200 rounded">
                  <thead className="bg-police-50 text-police-950 font-semibold">
                    <tr>
                      <th className="py-1.5 px-3 text-left border-b border-zinc-200">
                        {language === 'ne' ? 'फिल्ड' : 'Field'}
                      </th>
                      <th className="py-1.5 px-3 text-left border-b border-zinc-200">
                        {language === 'ne' ? 'अघिल्लो विवरण' : 'Previous Value'}
                      </th>
                      <th className="py-1.5 px-3 text-left border-b border-zinc-200">
                        {language === 'ne' ? 'प्रस्तावित नयाँ विवरण' : 'Proposed New Value'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {Object.entries(c.proposed_changes || {}).map(([field, newVal]) => (
                      <tr key={field}>
                        <td className="py-1.5 px-3 font-mono text-[11px] font-semibold text-zinc-700">{field}</td>
                        <td className="py-1.5 px-3 text-rose-700 bg-rose-50/40">{String(c.old_values?.[field] ?? '-')}</td>
                        <td className="py-1.5 px-3 text-emerald-800 bg-emerald-50/40 font-semibold">
                          {String(newVal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Approval Trail */}
              {(c.approved_by_name || c.applied_by_name) && (
                <div className="p-2.5 bg-emerald-50/70 border border-emerald-200 rounded text-xs space-y-1 text-emerald-950">
                  {c.approved_by_name && (
                    <div>
                      <strong>{language === 'ne' ? 'स्वीकृति दिने अधिकारी:' : 'Approved By:'}</strong>{' '}
                      {c.approved_by_name} ({c.approved_by_designation})
                      {c.approval_remarks && ` | ${c.approval_remarks}`}
                    </div>
                  )}
                  {c.applied_by_name && (
                    <div>
                      <strong>{language === 'ne' ? 'अन्तिम लागू गर्ने (IT/प्रशासक):' : 'Applied By:'}</strong>{' '}
                      {c.applied_by_name}
                    </div>
                  )}
                </div>
              )}

              {/* Action Controls */}
              {((c.status === 'pending' && canApprove) || (c.status === 'approved' && canApply)) && (
                <div className="pt-2 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <input
                    type="text"
                    aria-label={language === 'ne' ? 'स्वीकृति वा लागू टिप्पणी' : 'Approval or apply remarks'}
                    value={remarksMap[c.id] || ''}
                    onChange={(e) => setRemarksMap({ ...remarksMap, [c.id]: e.target.value })}
                    placeholder={language === 'ne' ? 'कैफियत / निर्णय टिप्पणी लेख्नुहोस्...' : 'Optional approval or implementation note...'}
                    className="flex-1 text-xs border border-zinc-300 rounded px-2.5 py-1.5 text-zinc-900"
                  />
                  <div className="flex items-center gap-2">
                    {c.status === 'pending' && canApprove && (
                      <>
                        <button
                          type="button"
                          disabled={actionId === c.id}
                          onClick={() => handleReview(c.id, 'rejected')}
                          className="px-3 py-1.5 rounded border border-crimson-200 bg-crimson-50 hover:bg-rose-100 text-crimson-700 text-xs font-semibold flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{language === 'ne' ? 'अस्वीकृत' : 'Reject'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={actionId === c.id}
                          onClick={() => handleReview(c.id, 'approved')}
                          className="px-3.5 py-1.5 rounded bg-police-700 hover:bg-police-800 text-white text-xs font-semibold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{language === 'ne' ? 'कार्यालय प्रमुख स्वीकृति' : 'Approve Correction'}</span>
                        </button>
                      </>
                    )}
                    {c.status === 'approved' && canApply && (
                      <button
                        type="button"
                        disabled={actionId === c.id}
                        onClick={() => handleApply(c.id)}
                        className="px-4 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{language === 'ne' ? 'स्वीकृत संशोधन लागू गर्नुहोस् (Final Apply)' : 'Apply Final Correction'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
