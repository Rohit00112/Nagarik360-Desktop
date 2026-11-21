import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Search, 
  CheckCircle, 
  RefreshCw,
  X,
  Edit2,
  Save
} from 'lucide-react';
import { CaseRequest } from '../lib/types';
import { fetchRequests, updateCaseRequest } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { PageWatermark } from '../components/common/PageWatermark';

export const Requests: React.FC = () => {
  const { language, t, formatNum } = useLanguage();
  const [requests, setRequests] = useState<CaseRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCase, setSelectedCase] = useState<CaseRequest | null>(null);

  // Edit state in modal
  const [isEditing, setIsEditing] = useState(false);
  const [editStatus, setEditStatus] = useState('');
  const [editJustification, setEditJustification] = useState('');
  const [editResolution, setEditResolution] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadRequests = async () => {
    setLoading(true);
    const data = await fetchRequests(statusFilter !== 'all' ? statusFilter : undefined);
    setRequests(data);
    setLoading(false);
  };

  useEffect(() => {
    loadRequests();
  }, [statusFilter]);

  const handleOpenCase = (c: CaseRequest) => {
    setSelectedCase(c);
    setEditStatus(c.status);
    setEditJustification('');
    setEditResolution(c.description || '');
    setIsEditing(false);
  };

  const handleSaveUpdate = async () => {
    if (!selectedCase) return;
    setUpdating(true);
    try {
      await updateCaseRequest(selectedCase.case_id || selectedCase.id, {
        status: editStatus,
        justification: editJustification || `केस स्थिति ${editStatus} मा अद्यावधिक`,
        resolution_details: editResolution
      });
      setIsEditing(false);
      setSelectedCase(null);
      await loadRequests();
    } catch (err) {
      console.error('Case update error:', err);
    } finally {
      setUpdating(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'resolved':
      case 'closed':
        return <span className="bg-emerald-50 text-emerald-700 border border-emerald-200/50 text-[10px] font-medium px-2 py-0.5 rounded">{language === 'ne' ? 'सम्पन्न' : 'Resolved'}</span>;
      case 'waiting_for_info':
      case 'on_hold':
        return <span className="bg-amber-50 text-amber-700 border border-amber-200/50 text-[10px] font-medium px-2 py-0.5 rounded">{language === 'ne' ? 'कागजात अपुग' : 'Waiting Info'}</span>;
      case 'in_progress':
        return <span className="bg-zinc-100 text-zinc-800 border border-zinc-200 text-[10px] font-medium px-2 py-0.5 rounded">{language === 'ne' ? 'प्रक्रियामा' : 'In Progress'}</span>;
      default:
        return <span className="bg-zinc-100 text-zinc-700 border border-zinc-200 text-[10px] font-medium px-2 py-0.5 rounded">{language === 'ne' ? 'नयाँ दर्ता' : 'Registered'}</span>;
    }
  };

  const filtered = requests.filter(r => {
    if (!searchQuery) return true;
    return (
      r.case_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.department_name && r.department_name.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 font-sans relative min-h-[600px]">
      <PageWatermark />
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-zinc-200">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight flex items-center gap-2">
            <FileText className="w-4 h-4 text-zinc-700" />
            <span>{language === 'ne' ? 'उजुरी तथा निवेदनहरू (Case Complaints)' : 'Citizen Complaints & Petitions'}</span>
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {language === 'ne' 
              ? 'नागरिक सहायता कक्षबाट दर्ता भई सम्बन्धित शाखामा सम्प्रेषण गरिएका औपचारिक निवेदन तथा उजुरीहरूको अनुगमन' 
              : 'Track petitions and formal complaints routed to respective police departments'}
          </p>
        </div>

        <button
          onClick={loadRequests}
          className="p-1.5 text-zinc-600 hover:text-zinc-900 bg-white border border-zinc-200 rounded text-xs font-medium transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t('action_refresh')}</span>
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-xs overflow-x-auto pb-1 sm:pb-0 font-medium">
          {[
            { id: 'all', labelNe: 'सबै केसहरू', labelEn: 'All Petitions' },
            { id: 'registered', labelNe: 'नयाँ दर्ता', labelEn: 'Registered' },
            { id: 'in_progress', labelNe: 'प्रक्रियामा', labelEn: 'In Progress' },
            { id: 'waiting_for_info', labelNe: 'कागजात अपुग', labelEn: 'Awaiting Info' },
            { id: 'resolved', labelNe: 'सम्पन्न', labelEn: 'Resolved' }
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setStatusFilter(s.id)}
              className={`px-3 py-1.5 rounded-md transition whitespace-nowrap text-xs font-semibold ${
                statusFilter === s.id 
                  ? 'bg-police-700 text-white font-bold shadow-xs' 
                  : 'bg-police-50 border border-police-200 text-police-900 hover:bg-police-100 font-semibold'
              }`}
            >
              {language === 'ne' ? s.labelNe : s.labelEn}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={language === 'ne' ? 'केस नं, विषय वा शाखा खोज्नुहोस्...' : 'Search case, subject, department...'}
            className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-zinc-200 rounded outline-none focus:border-zinc-400 text-zinc-900"
          />
        </div>
      </div>

      {/* Requests Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-zinc-400 text-xs">
            <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-zinc-500" />
            {language === 'ne' ? 'केसहरू लोड हुँदैछन्...' : 'Loading petitions...'}
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white rounded-lg border border-zinc-200">
            <CheckCircle className="w-6 h-6 text-zinc-400 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-zinc-700">
              {language === 'ne' ? 'कुनै केस भेटिएन' : 'No petitions found'}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              {language === 'ne' ? 'छानिएको वर्गमा कुनै उजुरी वा निवेदन दर्ता छैन।' : 'No records exist under selected criteria.'}
            </p>
          </div>
        ) : (
          filtered.map((r) => (
            <div 
              key={r.id}
              onClick={() => handleOpenCase(r)}
              className="bg-white p-4 rounded-lg border border-zinc-200 hover:border-zinc-300 transition cursor-pointer space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-zinc-600">
                  {r.case_id}
                </span>
                {getStatusBadge(r.status)}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-zinc-900">
                  {r.title}
                </h3>
                <p className="text-xs text-zinc-500 mt-1 line-clamp-2 font-normal">
                  {r.description}
                </p>
              </div>

              <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px] text-zinc-500">
                <span>{language === 'ne' ? 'शाखा:' : 'Dept:'} <strong className="text-zinc-800 font-medium">{r.department_name}</strong></span>
                <span>{language === 'ne' ? 'अधिकृत:' : 'Officer:'} <strong className="text-zinc-800 font-medium">{r.assigned_officer_name || (language === 'ne' ? 'तोकिएको छैन' : 'Unassigned')}</strong></span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Case Details Drawer / Modal */}
      {selectedCase && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg border border-zinc-200 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3 border-b border-zinc-200 flex items-center justify-between">
              <div>
                <span className="font-mono text-[11px] text-zinc-500">{selectedCase.case_id}</span>
                <h3 className="text-sm font-semibold text-zinc-900">{selectedCase.title}</h3>
              </div>
              <button 
                onClick={() => setSelectedCase(null)}
                className="text-zinc-400 hover:text-zinc-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-zinc-500 font-medium">{language === 'ne' ? 'कार्य स्थिति' : 'Status'}</span>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="text-zinc-600 hover:text-zinc-900 flex items-center gap-1 text-[11px]"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>{language === 'ne' ? 'स्थिति परिवर्तन गर्नुहोस्' : 'Update Status'}</span>
                    </button>
                  )}
                </div>

                {!isEditing ? (
                  <div>{getStatusBadge(selectedCase.status)}</div>
                ) : (
                  <div className="space-y-2 bg-zinc-50 p-3 rounded border border-zinc-200">
                    <div>
                      <label className="text-[11px] font-medium text-zinc-700 block mb-1">
                        {language === 'ne' ? 'नयाँ स्थिति चयन गर्नुहोस्:' : 'Select New Status:'}
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded px-2.5 py-1.5 text-xs text-zinc-900"
                      >
                        <option value="registered">{language === 'ne' ? 'नयाँ दर्ता (Registered)' : 'Registered'}</option>
                        <option value="in_progress">{language === 'ne' ? 'प्रक्रियामा (In Progress)' : 'In Progress'}</option>
                        <option value="waiting_for_info">{language === 'ne' ? 'कागजात अपुग (Waiting Info)' : 'Waiting Info'}</option>
                        <option value="resolved">{language === 'ne' ? 'सम्पन्न / फछ्र्यौट (Resolved)' : 'Resolved'}</option>
                        <option value="closed">{language === 'ne' ? 'बन्द गरिएको (Closed)' : 'Closed'}</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-medium text-zinc-700 block mb-1">
                        {language === 'ne' ? 'अद्यावधिक कारण / कैफियत:' : 'Reason / Justification:'}
                      </label>
                      <input
                        type="text"
                        value={editJustification}
                        onChange={(e) => setEditJustification(e.target.value)}
                        placeholder={language === 'ne' ? 'स्थिति परिवर्तनको कारण लेख्नुहोस्...' : 'State reason for status update...'}
                        className="w-full bg-white border border-zinc-200 rounded px-2.5 py-1.5 text-xs text-zinc-900"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsEditing(false)}
                        className="px-2.5 py-1 rounded bg-white border border-zinc-200 text-zinc-600 text-xs"
                      >
                        {t('action_cancel')}
                      </button>
                      <button
                        type="button"
                        disabled={updating}
                        onClick={handleSaveUpdate}
                        className="px-3 py-1 rounded bg-police-700 hover:bg-police-800 text-white text-xs font-medium flex items-center gap-1.5 shadow-xs"
                      >
                        <Save className="w-3 h-3" />
                        <span>{updating ? 'सुरक्षित हुँदैछ...' : 'अद्यावधिक सुरक्षित गर्नुहोस्'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <span className="text-zinc-500 block mb-0.5">{language === 'ne' ? 'विस्तृत व्यहोरा' : 'Description'}</span>
                <p className="text-zinc-800 bg-zinc-50 p-2.5 rounded border border-zinc-200 leading-relaxed font-normal">
                  {selectedCase.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-100">
                <div>
                  <span className="text-zinc-500 block">{language === 'ne' ? 'सेवाग्राहीको नाम' : 'Citizen Name'}</span>
                  <span className="font-medium text-zinc-900">{selectedCase.citizen_name || '-'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">{language === 'ne' ? 'सम्पर्क नम्बर' : 'Contact No.'}</span>
                  <span className="font-medium text-zinc-900 font-mono">{selectedCase.citizen_phone || '-'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-100">
                <div>
                  <span className="text-zinc-500 block">{language === 'ne' ? 'सम्बन्धित शाखा' : 'Department'}</span>
                  <span className="font-medium text-zinc-900">{selectedCase.department_name}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">{language === 'ne' ? 'जिम्मेवार अधिकृत' : 'Assigned Officer'}</span>
                  <span className="font-medium text-zinc-900">{selectedCase.assigned_officer_name || (language === 'ne' ? 'तोकिएको छैन' : 'Unassigned')}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedCase(null)}
                  className="px-4 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium"
                >
                  {t('action_close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
