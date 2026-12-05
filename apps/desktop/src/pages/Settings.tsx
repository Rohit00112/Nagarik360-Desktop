import React, { useState, useEffect, useRef } from 'react';
import {
  Sliders,
  Printer,
  ShieldCheck,
  Save,
  CheckCircle2,
  HardDrive,
  Cloud,
  RefreshCw,
  Download,
  Upload,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  KeyRound,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useStationConfig, StationConfig } from '../context/StationConfigContext';
import { StorageSyncStatus } from '../lib/types';
import {
  fetchSyncStatus,
  updateSyncConfig,
  testCloudBackupConnection,
  runCloudSync,
  downloadNewLocalBackup,
  restoreLocalBackupFile,
  changeOwnPassword,
} from '../lib/api';

export const Settings: React.FC = () => {
  const { language, setLanguage, formatNum } = useLanguage();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { stationConfig, saveStationConfig } = useStationConfig();
  const isAdmin = user?.role === 'super_admin';
  const canOperateBackup = user?.role === 'super_admin' || user?.role === 'office_chief';

  const [config, setConfig] = useState<StationConfig>(stationConfig);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Self-service password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  // Local Storage & Cloud Backup State
  const [syncStatus, setSyncStatus] = useState<StorageSyncStatus | null>(null);
  const [loadingSync, setLoadingSync] = useState(false);
  const [runningSyncMode, setRunningSyncMode] = useState<string | null>(null);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [restoringFile, setRestoringFile] = useState(false);
  const [confirmCloudRestore, setConfirmCloudRestore] = useState(false);

  // Admin-only collapsible cloud connection panel
  const [showCloudSetup, setShowCloudSetup] = useState(false);
  const [cloudUrlInput, setCloudUrlInput] = useState('');
  const [showCloudUrl, setShowCloudUrl] = useState(false);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [syncIntervalSeconds, setSyncIntervalSeconds] = useState(300);
  const [testingCloud, setTestingCloud] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const loadSyncStatus = async () => {
    setLoadingSync(true);
    const data = await fetchSyncStatus();
    if (data) {
      setSyncStatus(data);
      setAutoSyncEnabled(data.cloud_backup.auto_sync_enabled);
      setSyncIntervalSeconds(data.cloud_backup.sync_interval_seconds || 300);
    }
    setLoadingSync(false);
  };

  useEffect(() => {
    setConfig(stationConfig);
  }, [stationConfig]);

  useEffect(() => {
    loadSyncStatus();
  }, []);

  const formatBytes = (bytes?: number | null) => {
    if (!bytes || bytes <= 0) return language === 'ne' ? 'तयार' : 'Ready';
    if (bytes < 1024 * 1024) {
      return `${formatNum((bytes / 1024).toFixed(1))} KB`;
    }
    return `${formatNum((bytes / (1024 * 1024)).toFixed(2))} MB`;
  };

  const formatTimestamp = (iso?: string | null) => {
    if (!iso) return language === 'ne' ? 'अहिलेसम्म भएको छैन' : 'Never';
    try {
      const dt = new Date(iso);
      return dt.toLocaleString(language === 'ne' ? 'ne-NP' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return iso;
    }
  };

  const handleRunCloudSync = async (mode: 'two_way' | 'backup_only' | 'restore_from_cloud') => {
    setRunningSyncMode(mode);
    setConfirmCloudRestore(false);
    try {
      const res = await runCloudSync(mode);
      if (res?.status) {
        setSyncStatus(res.status);
      }
      const r = res?.result;
      if (r?.success) {
        showToast(
          language === 'ne'
            ? `क्लाउड सिङ्क सम्पन्न भयो (पठाइएको: ${formatNum(r.pushed_count || 0)}, प्राप्त: ${formatNum(r.pulled_count || 0)})।`
            : `Cloud sync completed (pushed: ${r.pushed_count || 0}, pulled: ${r.pulled_count || 0}).`,
          'success'
        );
      } else {
        showToast(
          language === 'ne'
            ? 'क्लाउड सर्भर हाल उपलब्ध छैन। तपाईंको सम्पूर्ण डेटा स्थानीय भण्डारणमा सुरक्षित छ।'
            : r?.message || 'Cloud sync could not complete. Local records remain safe.',
          'warning'
        );
      }
    } catch (err: any) {
      showToast(err.message || 'Cloud sync failed', 'error');
    } finally {
      setRunningSyncMode(null);
    }
  };

  const handleDownloadLocalBackup = async () => {
    setDownloadingBackup(true);
    try {
      const fname = await downloadNewLocalBackup();
      showToast(
        language === 'ne'
          ? `स्थानीय ब्याकअप सुरक्षित र डाउनलोड गरियो (${fname})।`
          : `Local backup created and downloaded (${fname}).`,
        'success'
      );
      await loadSyncStatus();
    } catch (err: any) {
      showToast(err.message || 'Could not create local backup', 'error');
    } finally {
      setDownloadingBackup(false);
    }
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoringFile(true);
    try {
      const res = await restoreLocalBackupFile(file);
      if (res?.status) setSyncStatus(res.status);
      const inserted = res?.result?.inserted_count ?? 0;
      const updated = res?.result?.updated_count ?? 0;
      showToast(
        language === 'ne'
          ? `ब्याकअप पुनःस्थापना सम्पन्न (नयाँ: ${formatNum(inserted)}, अद्यावधिक: ${formatNum(updated)})।`
          : `Backup restored successfully (inserted: ${inserted}, updated: ${updated}).`,
        'success'
      );
    } catch (err: any) {
      showToast(err.message || 'Could not restore backup file', 'error');
    } finally {
      setRestoringFile(false);
    }
  };

  const handleTestCloudConnection = async () => {
    setTestingCloud(true);
    try {
      const res = await testCloudBackupConnection(cloudUrlInput.trim() || undefined);
      showToast(
        res.connected
          ? language === 'ne'
            ? 'क्लाउड ब्याकअप जडान सफल भयो।'
            : 'Cloud backup connection verified.'
          : language === 'ne'
          ? 'क्लाउड ब्याकअपमा जडान हुन सकेन। ठेगाना र नेटवर्क जाँच गर्नुहोस्।'
          : res.message,
        res.connected ? 'success' : 'error'
      );
    } catch (err: any) {
      showToast(err.message || 'Connection test failed', 'error');
    } finally {
      setTestingCloud(false);
    }
  };

  const handleSaveCloudConfig = async () => {
    setSavingCloud(true);
    try {
      const payload: {
        cloud_database_url?: string;
        auto_sync_enabled: boolean;
        sync_interval_seconds: number;
        test_connection: boolean;
      } = {
        auto_sync_enabled: autoSyncEnabled,
        sync_interval_seconds: syncIntervalSeconds,
        test_connection: true,
      };
      if (cloudUrlInput.trim()) {
        payload.cloud_database_url = cloudUrlInput.trim();
      }
      const res = await updateSyncConfig(payload);
      if (res?.status) setSyncStatus(res.status);
      setCloudUrlInput('');
      const ok = res?.connection_test?.connected;
      showToast(
        ok === false
          ? language === 'ne'
            ? 'सेटिङ सुरक्षित गरियो तर क्लाउड जडान अहिले उपलब्ध छैन।'
            : 'Settings saved, but cloud backup is currently unreachable.'
          : language === 'ne'
          ? 'क्लाउड ब्याकअप सेटिङ सफलतापूर्वक सुरक्षित गरियो।'
          : 'Cloud backup settings saved successfully.',
        ok === false ? 'warning' : 'success'
      );
    } catch (err: any) {
      showToast(err.message || 'Could not save backup settings', 'error');
    } finally {
      setSavingCloud(false);
    }
  };

  const handleClearCloudConfig = async () => {
    setSavingCloud(true);
    try {
      const res = await updateSyncConfig({ cloud_database_url: '' });
      if (res?.status) setSyncStatus(res.status);
      setCloudUrlInput('');
      showToast(
        language === 'ne'
          ? 'क्लाउड ब्याकअप जडान हटाइयो। स्थानीय भण्डारण सक्रिय छ।'
          : 'Cloud backup disconnected. Local storage remains active.',
        'info'
      );
    } catch (err: any) {
      showToast(err.message || 'Could not clear cloud backup', 'error');
    } finally {
      setSavingCloud(false);
    }
  };

  const getCloudBadge = () => {
    const st = syncStatus?.cloud_backup?.status || 'not_configured';
    switch (st) {
      case 'synced':
        return {
          cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          label: language === 'ne' ? 'क्लाउड सिङ्क सम्पन्न' : 'Synced',
        };
      case 'syncing':
        return {
          cls: 'bg-blue-50 text-blue-800 border-blue-200',
          label: language === 'ne' ? 'सिङ्क हुँदैछ...' : 'Syncing...',
        };
      case 'offline':
        return {
          cls: 'bg-amber-50 text-amber-900 border-amber-300',
          label: language === 'ne' ? 'क्लाउड प्रतीक्षामा (स्थानीय सुरक्षित)' : 'Offline (Local Safe)',
        };
      case 'error':
        return {
          cls: 'bg-crimson-50 text-crimson-800 border-crimson-200',
          label: language === 'ne' ? 'जडान जाँच आवश्यक' : 'Attention Needed',
        };
      default:
        return {
          cls: 'bg-zinc-100 text-zinc-700 border-zinc-300',
          label: language === 'ne' ? 'सेट गरिएको छैन' : 'Not Configured',
        };
    }
  };

  const cloudBadge = getCloudBadge();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveStationConfig(config);
      setSavedSuccess(true);
      showToast(
        language === 'ne'
          ? 'कार्यालय तथा डेस्क विवरण सुरक्षित गरियो।'
          : 'Station and desk configuration saved.',
        'success'
      );
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      showToast(err.message || 'Could not save settings', 'error');
    }
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPwd(true);
    try {
      await changeOwnPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      showToast(
        language === 'ne'
          ? 'तपाईंको पासवर्ड सफलतापूर्वक परिवर्तन गरियो।'
          : 'Your password has been updated.',
        'success'
      );
    } catch (err: any) {
      showToast(err.message || 'Could not change password', 'error');
    } finally {
      setChangingPwd(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 font-sans">
      {/* Title */}
      <div className="pb-4 border-b border-zinc-200">
        <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
          {language === 'ne' ? 'प्रहरी डेस्क तथा कार्यालय व्यवस्थापन' : 'Station & Desk Configuration'}
        </h1>
        <p className="text-xs text-zinc-600 mt-0.5">
          {language === 'ne'
            ? 'कार्यालय परिचय, दर्ता डेस्क प्राथमिकता, मुद्रण रसिद ढाँचा तथा सुरक्षा अनुपालन'
            : 'Station profile, desk preferences, receipt print templates, and security compliance'}
        </p>
      </div>

      {savedSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-xs text-emerald-800 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>
            {language === 'ne' 
              ? 'कार्यालय तथा डेस्क विवरण सफलतापूर्वक सुरक्षित गरियो।' 
              : 'Station and desk configuration saved successfully.'}
          </span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Office & Desk Profile */}
        <div className="bg-white p-5 rounded-lg border border-police-100 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-police-100">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full border-2 border-police-200 overflow-hidden bg-white shadow-xs p-0.5 shrink-0">
                <img src="/logo.png" alt="Nepal Police Emblem" className="w-full h-full object-contain" />
              </div>
              <div>
                <h2 className="text-xs font-bold text-police-950">
                  {language === 'ne' ? 'कार्यालय तथा सहायता कक्ष विवरण' : 'Police Station & Citizen Desk Profile'}
                </h2>
                <p className="text-[11px] text-zinc-500">
                  {language === 'ne' ? 'नेपाल प्रहरी आधिकारिक डिजिटल छाप तथा मुचुल्का पहिचान' : 'Official Nepal Police seal and desk credentials'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'कार्यालयको नाम (Station / Office Name)' : 'Station / Office Name'}
              </label>
              <input
                type="text"
                value={config.stationName}
                onChange={(e) => setConfig({ ...config, stationName: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'डेस्क / काउन्टर नं. (Desk Identifier)' : 'Desk / Counter Identifier'}
              </label>
              <input
                type="text"
                value={config.deskIdentifier}
                onChange={(e) => setConfig({ ...config, deskIdentifier: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'दर्ता अधिकृत / प्रमुख (Desk Officer in Charge)' : 'Desk Officer in Charge'}
              </label>
              <input
                type="text"
                value={config.inChargeOfficer}
                onChange={(e) => setConfig({ ...config, inChargeOfficer: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'आधिकारिक सम्पर्क / हेल्पलाइन (Helpline)' : 'Official Helpline / Contact'}
              </label>
              <input
                type="text"
                value={config.helpline}
                onChange={(e) => setConfig({ ...config, helpline: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Operational Preferences */}
        <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-zinc-100">
            <Sliders className="w-4 h-4 text-zinc-700" />
            <h2 className="text-xs font-semibold text-zinc-900">
              {language === 'ne' ? 'प्रणाली सञ्चालन तथा डिस्प्ले प्राथमिकता' : 'Operational & Display Preferences'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'प्राथमिक भाषा (Default System Language)' : 'Default System Language'}
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'ne' | 'en')}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              >
                <option value="ne">नेपाली (नेपाल सरकारको आधिकारिक भाषा)</option>
                <option value="en">English (Official Government Translation)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'तालिका प्रदर्शन ढाँचा (Table Density)' : 'Default Table Density'}
              </label>
              <select
                value={config.tableDensity}
                onChange={(e) => setConfig({ ...config, tableDensity: e.target.value as 'compact' | 'spacious' })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              >
                <option value="compact">{language === 'ne' ? 'सघन ढाँचा (Compact View)' : 'Compact View'}</option>
                <option value="spacious">{language === 'ne' ? 'विस्तृत ढाँचा (Spacious View)' : 'Spacious View'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'नयाँ दर्ताको पूर्वनिर्धारित स्थिति' : 'Default Status for New Entries'}
              </label>
              <select
                value={config.defaultStatus}
                onChange={(e) => setConfig({ ...config, defaultStatus: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              >
                <option value="काम भएको">{language === 'ne' ? 'काम भएको (Completed)' : 'Completed'}</option>
                <option value="प्रक्रियामा">{language === 'ne' ? 'प्रक्रियामा (In Progress)' : 'In Progress'}</option>
              </select>
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-800">
                <input
                  type="checkbox"
                  checked={config.autoDeparture}
                  onChange={(e) => setConfig({ ...config, autoDeparture: e.target.checked })}
                  className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 w-4 h-4"
                />
                <span>
                  {language === 'ne' 
                    ? 'कार्य सम्पन्न गर्दा प्रस्थान समय स्वतः थप गर्नुहोस्' 
                    : 'Auto-record departure timestamp when marking completed'}
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Section 3: Official Printing & Receipt Options */}
        <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-zinc-100">
            <Printer className="w-4 h-4 text-zinc-700" />
            <h2 className="text-xs font-semibold text-zinc-900">
              {language === 'ne' ? 'मुद्रण तथा रसिद सेटिङ्स' : 'Official Printing & Receipt Configuration'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'मुद्रण प्रतिलिपि संख्या (Receipt Copies)' : 'Default Receipt Copies'}
              </label>
              <select
                value={config.receiptCopies}
                onChange={(e) => setConfig({ ...config, receiptCopies: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              >
                <option value="1">{language === 'ne' ? '१ प्रति (सेवाग्राही मूल प्रति)' : '1 Copy (Citizen Original)'}</option>
                <option value="2">{language === 'ne' ? '२ प्रति (१ सेवाग्राही + १ कार्यालय अभिलेख)' : '2 Copies (Citizen + Police Record)'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'रसिद आकार र ढाँचा (Receipt Format)' : 'Receipt Print Format'}
              </label>
              <select
                value={config.receiptFormat}
                onChange={(e) =>
                  setConfig({ ...config, receiptFormat: e.target.value as 'thermal_80mm' | 'a5_official' })
                }
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              >
                <option value="a5_official">
                  {language === 'ne' ? 'A5 आधिकारिक प्रवेश रसिद (स्ट्यान्डर्ड प्रिन्टर)' : 'A5 Official Gate Pass (Standard Printer)'}
                </option>
                <option value="thermal_80mm">
                  {language === 'ne' ? '८० मि.मि. थर्मल रसिद (गेट स्लिप प्रिन्टर)' : '80mm Thermal Slip (POS Gate Printer)'}
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'रसिदको पुछार सन्देश (Footer Note)' : 'Receipt Footer Note'}
              </label>
              <input
                type="text"
                value={config.receiptFooter}
                onChange={(e) => setConfig({ ...config, receiptFooter: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              />
            </div>

            <div className="flex items-center pt-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-800">
                <input
                  type="checkbox"
                  checked={config.includeSeal}
                  onChange={(e) => setConfig({ ...config, includeSeal: e.target.checked })}
                  className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 w-4 h-4"
                />
                <span>
                  {language === 'ne' 
                    ? 'मुद्रणमा नेपाल प्रहरीको आधिकारिक छाप र लोगो समावेश गर्ने' 
                    : 'Include official emblem and police seal on printouts'}
                </span>
              </label>
            </div>

            <div className="flex items-center pt-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-800">
                <input
                  type="checkbox"
                  checked={config.includeQr}
                  onChange={(e) => setConfig({ ...config, includeQr: e.target.checked })}
                  className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 w-4 h-4"
                />
                <span>
                  {language === 'ne' 
                    ? 'रसिदमा डिजिटल प्रमाणीकरण क्युआर कोड (QR Verification) राख्ने' 
                    : 'Print digital QR verification code on slips'}
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Section 4: Local Storage & Cloud Backup */}
        <div className="bg-white p-5 rounded-lg border border-police-200 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-100">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-police-700" aria-hidden="true" />
              <h2 className="text-xs font-bold text-police-950">
                {language === 'ne' ? 'स्थानीय भण्डारण तथा क्लाउड ब्याकअप' : 'Local Storage & Cloud Backup'}
              </h2>
            </div>
            <button
              type="button"
              onClick={loadSyncStatus}
              disabled={loadingSync}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-zinc-200 hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700"
            >
              <RefreshCw className={`w-3 h-3 ${loadingSync ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{language === 'ne' ? 'स्थिति ताजा' : 'Refresh'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Local Storage Card */}
            <div className="p-3.5 bg-zinc-50 rounded-lg border border-zinc-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-police-950 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-police-700" aria-hidden="true" />
                  <span>{language === 'ne' ? 'प्राथमिक स्थानीय भण्डारण' : 'Primary Local Storage'}</span>
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  {language === 'ne' ? 'सक्रिय' : 'Active'}
                </span>
              </div>

              <p className="text-[11px] text-zinc-600 leading-relaxed">
                {language === 'ne'
                  ? 'सम्पूर्ण दर्ता, फलो-अप, गुनासो र प्रतिक्रिया पहिले यही कम्प्युटरमा सुरक्षित हुन्छन्, इन्टरनेट नभए पनि प्रणाली निर्बाध चल्छ।'
                  : 'All registrations, follow-ups, grievances, and feedback are saved locally first so desk operations continue even without internet.'}
              </p>

              {syncStatus && (
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div className="bg-white px-2.5 py-1.5 rounded border border-zinc-200">
                    <span className="text-zinc-500 block">{language === 'ne' ? 'सेवाग्राही दर्ता' : 'Visitor Records'}</span>
                    <strong className="text-police-950">{formatNum(syncStatus.local_storage.record_counts.visitors)}</strong>
                  </div>
                  <div className="bg-white px-2.5 py-1.5 rounded border border-zinc-200">
                    <span className="text-zinc-500 block">{language === 'ne' ? 'गुनासो / प्रतिक्रिया' : 'Grievances / Feedback'}</span>
                    <strong className="text-police-950">
                      {formatNum(syncStatus.local_storage.record_counts.grievances)} / {formatNum(syncStatus.local_storage.record_counts.feedbacks)}
                    </strong>
                  </div>
                  <div className="bg-white px-2.5 py-1.5 rounded border border-zinc-200">
                    <span className="text-zinc-500 block">{language === 'ne' ? 'स्थानीय भण्डारण आकार' : 'Local Data Size'}</span>
                    <strong className="text-police-950">{formatBytes(syncStatus.local_storage.size_bytes)}</strong>
                  </div>
                  <div className="bg-white px-2.5 py-1.5 rounded border border-zinc-200">
                    <span className="text-zinc-500 block">{language === 'ne' ? 'सुरक्षित ब्याकअप प्रति' : 'Saved Snapshots'}</span>
                    <strong className="text-police-950">{formatNum(syncStatus.local_storage.local_backup_count)}</strong>
                  </div>
                </div>
              )}

              <div className="text-[11px] text-zinc-500">
                {language === 'ne' ? 'अन्तिम स्थानीय ब्याकअप:' : 'Last local backup:'}{' '}
                <strong className="text-zinc-800">{formatTimestamp(syncStatus?.local_storage.last_local_backup_at)}</strong>
              </div>

              {canOperateBackup && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={downloadingBackup}
                    onClick={handleDownloadLocalBackup}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-police-300 hover:bg-police-50 text-police-900 text-[11px] font-semibold transition"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {downloadingBackup
                        ? language === 'ne'
                          ? 'तयार हुँदैछ...'
                          : 'Exporting...'
                        : language === 'ne'
                        ? 'स्थानीय ब्याकअप डाउनलोड'
                        : 'Download Local Backup'}
                    </span>
                  </button>

                  {isAdmin && (
                    <>
                      <input
                        ref={restoreInputRef}
                        type="file"
                        accept=".gz,.json"
                        onChange={handleRestoreFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={restoringFile}
                        onClick={() => restoreInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-zinc-300 hover:bg-zinc-100 text-zinc-800 text-[11px] font-semibold transition"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {restoringFile
                            ? language === 'ne'
                              ? 'पुनःस्थापना हुँदैछ...'
                              : 'Restoring...'
                            : language === 'ne'
                            ? 'फाइलबाट पुनःस्थापना'
                            : 'Restore Backup File'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Cloud Backup & Two-Way Sync Card */}
            <div className="p-3.5 bg-zinc-50 rounded-lg border border-zinc-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-police-950 flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5 text-police-700" aria-hidden="true" />
                  <span>{language === 'ne' ? 'क्लाउड ब्याकअप तथा सिङ्क' : 'Cloud Backup & Two-Way Sync'}</span>
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${cloudBadge.cls}`}>
                  {cloudBadge.label}
                </span>
              </div>

              <p className="text-[11px] text-zinc-600 leading-relaxed">
                {language === 'ne'
                  ? 'इन्टरनेट उपलब्ध हुँदा स्थानीय अभिलेखहरू सुरक्षित क्लाउड ब्याकअपमा स्वतः सिङ्क हुन्छन् र अन्य शाखाका अद्यावधिकहरू प्राप्त हुन्छन्।'
                  : 'Automatically backs up local records to the central cloud database and syncs updates across desks whenever connected.'}
              </p>

              <div className="space-y-1 text-[11px] text-zinc-600">
                <div>
                  {language === 'ne' ? 'अन्तिम क्लाउड सिङ्क:' : 'Last cloud sync:'}{' '}
                  <strong className="text-zinc-900">{formatTimestamp(syncStatus?.cloud_backup.last_sync_at)}</strong>
                </div>
                {syncStatus?.cloud_backup.configured && (
                  <div className="flex flex-wrap gap-3">
                    <span>
                      {language === 'ne' ? 'पठाइएको:' : 'Backed up:'}{' '}
                      <strong className="text-police-900">{formatNum(syncStatus.cloud_backup.last_pushed_count)}</strong>
                    </span>
                    <span>
                      {language === 'ne' ? 'प्राप्त:' : 'Pulled:'}{' '}
                      <strong className="text-police-900">{formatNum(syncStatus.cloud_backup.last_pulled_count)}</strong>
                    </span>
                    <span>
                      {language === 'ne' ? 'स्वतः सिङ्क:' : 'Auto-sync:'}{' '}
                      <strong className="text-police-900">
                        {syncStatus.cloud_backup.auto_sync_enabled
                          ? language === 'ne'
                            ? `हरेक ${formatNum(Math.round(syncStatus.cloud_backup.sync_interval_seconds / 60))} मिनेट`
                            : `Every ${Math.round(syncStatus.cloud_backup.sync_interval_seconds / 60)} min`
                          : language === 'ne'
                          ? 'बन्द'
                          : 'Off'}
                      </strong>
                    </span>
                  </div>
                )}
                {syncStatus?.cloud_backup.last_error && (
                  <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 mt-1">
                    {language === 'ne'
                      ? 'क्लाउड सर्भर हाल उपलब्ध छैन। स्थानीय भण्डारणमा सबै विवरण सुरक्षित छन्।'
                      : syncStatus.cloud_backup.last_error}
                  </p>
                )}
              </div>

              {canOperateBackup && syncStatus?.cloud_backup.configured && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={runningSyncMode !== null}
                    onClick={() => handleRunCloudSync('two_way')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white text-[11px] font-semibold transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${runningSyncMode === 'two_way' ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>
                      {runningSyncMode === 'two_way'
                        ? language === 'ne'
                          ? 'सिङ्क हुँदैछ...'
                          : 'Syncing...'
                        : language === 'ne'
                        ? 'सिङ्क र ब्याकअप गर्नुहोस्'
                        : 'Sync & Backup Now'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={runningSyncMode !== null}
                    onClick={() => handleRunCloudSync('backup_only')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-police-300 hover:bg-police-50 text-police-900 text-[11px] font-semibold transition"
                  >
                    <span>
                      {runningSyncMode === 'backup_only'
                        ? language === 'ne'
                          ? 'पठाइँदैछ...'
                          : 'Backing up...'
                        : language === 'ne'
                        ? 'क्लाउडमा पठाउनुहोस्'
                        : 'Backup to Cloud'}
                    </span>
                  </button>

                  {isAdmin && !confirmCloudRestore && (
                    <button
                      type="button"
                      disabled={runningSyncMode !== null}
                      onClick={() => setConfirmCloudRestore(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-amber-300 hover:bg-amber-50 text-amber-900 text-[11px] font-semibold transition"
                    >
                      <span>{language === 'ne' ? 'क्लाउडबाट पुनःस्थापना' : 'Restore from Cloud'}</span>
                    </button>
                  )}
                </div>
              )}

              {isAdmin && confirmCloudRestore && (
                <div className="p-2.5 rounded bg-amber-50 border border-amber-300 text-[11px] space-y-2">
                  <p className="font-semibold text-amber-950">
                    {language === 'ne'
                      ? 'क्लाउड ब्याकअपमा रहेका सबै अभिलेखहरू यस कम्प्युटरमा पुनःस्थापना गर्ने?'
                      : 'Pull and merge all records from the cloud backup into this workstation?'}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={runningSyncMode !== null}
                      onClick={() => handleRunCloudSync('restore_from_cloud')}
                      className="px-2.5 py-1 rounded bg-amber-700 hover:bg-amber-800 text-white font-semibold"
                    >
                      {language === 'ne' ? 'निश्चित गर्नुहोस्' : 'Confirm Restore'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCloudRestore(false)}
                      className="px-2.5 py-1 rounded bg-white border border-zinc-300 text-zinc-700 font-semibold"
                    >
                      {language === 'ne' ? 'रद्द' : 'Cancel'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Admin-Only Collapsible Cloud Backup Configuration */}
          {isAdmin && (
            <div className="border-t border-zinc-200 pt-3">
              <button
                type="button"
                onClick={() => setShowCloudSetup((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-police-800 hover:text-police-950"
              >
                {showCloudSetup ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {language === 'ne' ? 'क्लाउड ब्याकअप जडान व्यवस्थापन (प्रशासक मात्र)' : 'Manage Cloud Backup Connection (Administrator Only)'}
                </span>
              </button>

              {showCloudSetup && (
                <div className="mt-3 p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-3 text-xs">
                  {syncStatus?.cloud_backup.configured && (
                    <div className="text-[11px] text-zinc-600">
                      {language === 'ne' ? 'हालको सुरक्षित जडान:' : 'Current configured target:'}{' '}
                      <span className="font-mono text-zinc-800 break-all">{syncStatus.cloud_backup.masked_url}</span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="cloud-backup-uri" className="block text-xs font-medium text-zinc-700 mb-1">
                      {language === 'ne' ? 'क्लाउड ब्याकअप जडान ठेगाना' : 'Cloud Backup Connection Address'}
                    </label>
                    <div className="relative">
                      <input
                        id="cloud-backup-uri"
                        type={showCloudUrl ? 'text' : 'password'}
                        value={cloudUrlInput}
                        onChange={(e) => setCloudUrlInput(e.target.value)}
                        placeholder={
                          syncStatus?.cloud_backup.configured
                            ? language === 'ne'
                              ? 'परिवर्तन गर्न नयाँ जडान ठेगाना प्रविष्ट गर्नुहोस् (खाली छोडे पुरानै रहनेछ)'
                              : 'Enter new connection address to replace current target'
                            : language === 'ne'
                            ? 'केन्द्रीय क्लाउड डेटाबेस जडान ठेगाना प्रविष्ट गर्नुहोस्'
                            : 'Enter central cloud backup connection address'
                        }
                        className="w-full text-xs font-mono bg-white border border-zinc-300 rounded px-3 py-2 pr-9 text-zinc-900"
                      />
                      <button
                        type="button"
                        aria-label={showCloudUrl ? 'Hide connection address' : 'Show connection address'}
                        onClick={() => setShowCloudUrl((v) => !v)}
                        className="absolute right-2.5 top-2 text-zinc-500 hover:text-zinc-800"
                      >
                        {showCloudUrl ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-800">
                      <input
                        type="checkbox"
                        checked={autoSyncEnabled}
                        onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                        className="rounded border-zinc-300 w-4 h-4"
                      />
                      <span>{language === 'ne' ? 'स्वतः आवधिक क्लाउड सिङ्क सक्षम गर्ने' : 'Enable automatic background cloud sync'}</span>
                    </label>

                    <div>
                      <label htmlFor="sync-interval-select" className="block text-[11px] font-medium text-zinc-600 mb-1">
                        {language === 'ne' ? 'स्वतः सिङ्क अन्तराल' : 'Auto-Sync Interval'}
                      </label>
                      <select
                        id="sync-interval-select"
                        value={syncIntervalSeconds}
                        onChange={(e) => setSyncIntervalSeconds(Number(e.target.value))}
                        className="w-full text-xs bg-white border border-zinc-300 rounded px-2.5 py-1.5 text-zinc-900 font-medium"
                      >
                        <option value={60}>{language === 'ne' ? 'हरेक १ मिनेट' : 'Every 1 minute'}</option>
                        <option value={300}>{language === 'ne' ? 'हरेक ५ मिनेट (सिफारिस)' : 'Every 5 minutes (Recommended)'}</option>
                        <option value={900}>{language === 'ne' ? 'हरेक १५ मिनेट' : 'Every 15 minutes'}</option>
                        <option value={1800}>{language === 'ne' ? 'हरेक ३० मिनेट' : 'Every 30 minutes'}</option>
                        <option value={3600}>{language === 'ne' ? 'हरेक १ घण्टा' : 'Every 1 hour'}</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={testingCloud || savingCloud}
                      onClick={handleTestCloudConnection}
                      className="px-3 py-1.5 rounded bg-white border border-police-300 hover:bg-police-50 text-police-900 text-xs font-semibold"
                    >
                      {testingCloud
                        ? language === 'ne'
                          ? 'जाँच हुँदैछ...'
                          : 'Testing...'
                        : language === 'ne'
                        ? 'जडान परीक्षण'
                        : 'Test Connection'}
                    </button>
                    <button
                      type="button"
                      disabled={savingCloud || testingCloud}
                      onClick={handleSaveCloudConfig}
                      className="px-3.5 py-1.5 rounded bg-police-700 hover:bg-police-800 text-white text-xs font-semibold"
                    >
                      {savingCloud
                        ? language === 'ne'
                          ? 'सुरक्षित हुँदैछ...'
                          : 'Saving...'
                        : language === 'ne'
                        ? 'क्लाउड सेटिङ सुरक्षित'
                        : 'Save Backup Settings'}
                    </button>
                    {syncStatus?.cloud_backup.configured && (
                      <button
                        type="button"
                        disabled={savingCloud}
                        onClick={handleClearCloudConfig}
                        className="px-3 py-1.5 rounded bg-white border border-crimson-200 hover:bg-crimson-50 text-crimson-700 text-xs font-semibold ml-auto"
                      >
                        {language === 'ne' ? 'जडान हटाउनुहोस्' : 'Disconnect Cloud'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Section 5: Security & Compliance */}
        <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-zinc-100">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <h2 className="text-xs font-semibold text-zinc-900">
              {language === 'ne' ? 'डेटा सुरक्षा तथा अभिलेख अनुपालन' : 'Security & Record Compliance'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-zinc-50 rounded border border-zinc-200 space-y-1">
              <span className="text-zinc-500 font-medium block">
                {language === 'ne' ? 'डेटा भण्डारण सुरक्षा:' : 'Record Storage Policy:'}
              </span>
              <span className="font-semibold text-zinc-900 block">
                {language === 'ne' ? 'स्थानीय भण्डारण + सुरक्षित क्लाउड ब्याकअप' : 'On-Device Storage + Encrypted Cloud Backup'}
              </span>
              <p className="text-[11px] text-zinc-500">
                {language === 'ne' ? 'सम्पूर्ण नागरिक विवरण पहिले कार्यालयको स्थानीय प्रणालीमा सुरक्षित भई अधिकृत क्लाउड ब्याकअपमा संरक्षित रहन्छ।' : 'All citizen records are saved locally first and backed up exclusively to the authorized cloud archive.'}
              </p>
            </div>

            <div className="p-3 bg-zinc-50 rounded border border-zinc-200 space-y-1">
              <span className="text-zinc-500 font-medium block">
                {language === 'ne' ? 'कार्यसम्पादन अडिट अभिलेख:' : 'Official Audit Record:'}
              </span>
              <span className="font-semibold text-emerald-700 block">
                {language === 'ne' ? 'अपरिवर्तनीय डिजिटल अभिलेख सक्रिय' : 'Permanent Activity Logging Active'}
              </span>
              <p className="text-[11px] text-zinc-500">
                {language === 'ne' ? 'दर्ता, सम्पादन, प्रस्थान, ब्याकअप र निर्णयहरूको पूर्ण आधिकारिक अभिलेख सुरक्षित रहन्छ।' : 'Every registration, status update, checkout, and backup event is permanently recorded.'}
              </p>
            </div>
          </div>

          <div className="pt-2 text-[11px] text-zinc-500 flex justify-between items-center">
            <span>
              <strong>{language === 'ne' ? 'नागरिक सहायता (Nagarik360)' : 'Nagarik360 - Citizen Service System'}</strong>
            </span>
            <span>नेपाल सरकार | नेपाल प्रहरी</span>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="flex items-center gap-1.5 bg-police-700 hover:bg-police-800 text-white text-xs font-medium px-5 py-2.5 rounded-lg shadow-xs transition"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{language === 'ne' ? 'सेटिङ्स सुरक्षित गर्नुहोस्' : 'Save Configuration'}</span>
          </button>
        </div>
      </form>

      {/* Self-Service Account Password Change */}
      <form
        onSubmit={handleChangeOwnPassword}
        className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4"
      >
        <div className="flex items-center gap-2 pb-2 border-b border-zinc-100">
          <KeyRound className="w-4 h-4 text-police-700" aria-hidden="true" />
          <h2 className="text-xs font-semibold text-zinc-900">
            {language === 'ne' ? 'आफ्नो पासवर्ड परिवर्तन गर्नुहोस्' : 'Change Account Password'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end text-xs">
          <div>
            <label htmlFor="self-curr-pwd" className="block font-medium text-zinc-700 mb-1">
              {language === 'ne' ? 'हालको पासवर्ड' : 'Current Password'}
            </label>
            <input
              id="self-curr-pwd"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full bg-zinc-50 border border-zinc-300 rounded px-3 py-2 text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="self-new-pwd" className="block font-medium text-zinc-700 mb-1">
              {language === 'ne' ? 'नयाँ पासवर्ड (कम्तीमा ८ अक्षर)' : 'New Password (min 8 chars)'}
            </label>
            <input
              id="self-new-pwd"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full bg-zinc-50 border border-zinc-300 rounded px-3 py-2 text-zinc-900"
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={changingPwd}
              className="w-full px-4 py-2 rounded bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white font-semibold transition"
            >
              {changingPwd
                ? language === 'ne'
                  ? 'परिवर्तन हुँदै...'
                  : 'Updating...'
                : language === 'ne'
                ? 'पासवर्ड अद्यावधिक'
                : 'Update Password'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
