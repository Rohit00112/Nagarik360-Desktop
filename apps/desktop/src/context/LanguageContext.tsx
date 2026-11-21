import React, { createContext, useContext, useState, useEffect } from 'react';
import { toNepaliDigits } from '../lib/nepaliDate';

export type Language = 'ne' | 'en';

interface Translations {
  [key: string]: {
    ne: string;
    en: string;
  };
}

export const translations: Translations = {
  // App & Org
  org_name: { ne: 'नेपाल प्रहरी', en: 'Nepal Police' },
  dept_name: { ne: 'नागरिक सहायता कक्ष', en: 'Citizen Assistance Desk' },
  app_title: { ne: 'नागरिक सहायता', en: 'Nagarik360' },
  app_subtitle: { ne: 'सेवाग्राही दर्ता तथा व्यवस्थापन प्रणाली', en: 'Visitor & Complaint Management System' },
  server_online: { ne: 'सर्भर जोडिएको', en: 'Server Connected' },
  server_offline: { ne: 'स्थानीय अफलाइन मोड', en: 'Local Offline Mode' },

  // Roles
  role_admin: { ne: 'प्रशासक', en: 'Admin' },
  role_reception: { ne: 'सहायता कक्ष', en: 'Reception' },
  role_dept_head: { ne: 'शाखा प्रमुख', en: 'Dept Head' },
  role_officer: { ne: 'अधिकृत', en: 'Officer' },

  // Sidebar Sections
  nav_core: { ne: 'दैनिक कार्य', en: 'CORE OPERATIONS' },
  nav_cases: { ne: 'अनुसन्धान र उजुरी', en: 'CASES & INTELLIGENCE' },
  nav_system: { ne: 'संगठन र अडिट', en: 'SYSTEM & ROSTER' },

  // Nav Items
  nav_dashboard: { ne: 'ड्यासबोर्ड', en: 'Dashboard' },
  nav_visitors: { ne: 'नागरिक दर्ता पुस्तिका', en: 'Visitors Register' },
  nav_new_entry: { ne: 'नयाँ सेवाग्राही दर्ता', en: 'New Registration' },
  nav_pending: { ne: 'बाँकी तथा फलो-अप', en: 'Pending & Delays' },
  nav_ai: { ne: 'केस नजिर तथा ए.आई.', en: 'Precedents & AI' },
  nav_requests: { ne: 'उजुरी तथा निवेदनहरू', en: 'Case Files' },
  nav_departments: { ne: 'शाखा तथा विभागहरू', en: 'Departments' },
  nav_officers: { ne: 'अधिकृत रोष्टर', en: 'Officer Directory' },
  nav_reports: { ne: 'कार्यसम्पादन प्रतिवेदन', en: 'Reports & Analytics' },
  nav_audit: { ne: 'सुरक्षित अडिट लग', en: 'Audit Trail' },
  nav_settings: { ne: 'प्रणाली सेटिङ्स', en: 'Settings' },

  // Common Actions
  action_save: { ne: 'सुरक्षित गर्नुहोस्', en: 'Save' },
  action_cancel: { ne: 'रद्द गर्नुहोस्', en: 'Cancel' },
  action_edit: { ne: 'सम्पादन', en: 'Edit' },
  action_delete: { ne: 'हटाउनुहोस्', en: 'Delete' },
  action_view: { ne: 'विवरण हेर्नुहोस्', en: 'View Details' },
  action_close: { ne: 'बन्द गर्नुहोस्', en: 'Close' },
  action_refresh: { ne: 'ताजा गर्नुहोस्', en: 'Refresh' },
  action_print: { ne: 'प्रिन्ट गर्नुहोस्', en: 'Print' },
  action_export_csv: { ne: 'CSV निर्यात', en: 'Export CSV' },
  action_search: { ne: 'खोज्नुहोस्...', en: 'Search...' },
  action_depart: { ne: 'प्रस्थान', en: 'Depart' },

  // 14-Column Ledger Page
  ledger_title: { ne: 'आधिकारिक नागरिक दर्ता पुस्तिका (१४ स्तम्भ डिजिटल लेजर)', en: 'Official Citizen Register (14-Column Digital Ledger)' },
  ledger_subtitle: { ne: 'प्रहरी कार्यालयको सक्कल हस्तलिखित दर्ता किताब अनुसारको पूर्ण १४ स्तम्भीय आधिकारिक डिजिटल लेजर', en: 'Full 14-column official digital register matching the physical police desk logbook' },
  ledger_badge: { ne: '१४ स्तम्भ आधिकारिक दर्ता', en: 'Official 14-Column Ledger' },
  density_compact: { ne: 'सघन ढाँचा (Compact)', en: 'Compact View' },
  density_spacious: { ne: 'विस्तृत ढाँचा (Spacious)', en: 'Spacious View' },

  // Filter Tabs
  tab_all: { ne: 'सबै', en: 'All' },
  tab_completed: { ne: 'काम भएको', en: 'Completed' },
  tab_delayed: { ne: 'काम नभएको', en: 'Delayed' },
  tab_in_progress: { ne: 'प्रक्रियामा', en: 'In Progress' },
  tab_on_premises: { ne: 'कार्यालय भित्र', en: 'On Premises' },

  // 14 Columns
  col_1_sn: { ne: '१. क्र.सं.', en: '1. S.N.' },
  col_2_arrival: { ne: '२. आएको मिति, समय', en: '2. Arrival Date & Time' },
  col_3_departure: { ne: '३. गएको समय', en: '3. Departure Time' },
  col_4_name: { ne: '४. सेवाग्राहीको नाम/थर', en: '4. Citizen Full Name' },
  col_5_address: { ne: '५. ठेगाना', en: '5. Address' },
  col_6_mobile: { ne: '६. मोबाइल नं.', en: '6. Mobile No.' },
  col_7_vehicle: { ne: '७. सवारी साधन', en: '7. Vehicle Used' },
  col_8_purpose: { ne: '८. काम (उद्देश्य/व्यहोरा)', en: '8. Purpose / Description' },
  col_9_dept: { ne: '९. सम्बन्धित शाखा / अधिकारी', en: '9. Department / Officer' },
  col_10_status: { ne: '१०. काम भए/नभएको', en: '10. Work Status' },
  col_11_delay_reason: { ne: '११. काम नहुनको कारण', en: '11. Delay Reason' },
  col_12_next_date: { ne: '१२. पुनः आउने मिति', en: '12. Next Visit Date' },
  col_13_followup: { ne: '१३. FOLLOW UP प्रगति / समाधान', en: '13. Follow-up Progress' },
  col_14_remarks: { ne: '१४. कै.', en: '14. Remarks' },
  col_actions: { ne: 'कार्य', en: 'Action' },

  // Status Values
  status_completed: { ne: 'काम भएको', en: 'Completed' },
  status_delayed: { ne: 'काम नभएको', en: 'Delayed' },
  status_in_progress: { ne: 'प्रक्रियामा', en: 'In Progress' },
  status_on_premises: { ne: 'कार्यालय भित्र', en: 'On Premises' },

  // Dashboard Metrics
  metric_total: { ne: 'कुल दर्ता संख्या', en: 'Total Registered' },
  metric_total_desc: { ne: 'दर्ता किताबमा अभिलेख', en: 'Official ledger entries' },
  metric_completed: { ne: 'काम भएको (सम्पन्न)', en: 'Completed / Resolved' },
  metric_completed_desc: { ne: 'फछ्र्यौट भएका केसहरू', en: 'Successfully handled' },
  metric_delayed: { ne: 'काम नभएको (रोकिएको)', en: 'Pending Delays' },
  metric_delayed_desc: { ne: 'कागजात अपुग वा बाँकी', en: 'Awaiting docs or action' },
  metric_active: { ne: 'कार्यालय भित्र उपस्थित', en: 'Active On Premises' },
  metric_active_desc: { ne: 'प्रस्थान हुन बाँकी सेवाग्राही', en: 'Visitors currently inside' },
  dash_quick_register: { ne: 'नयाँ दर्ता गर्नुहोस्', en: 'New Registration' },
  dash_full_ledger: { ne: 'दर्ता किताब हेर्नुहोस्', en: 'View Full Ledger' },

  // Registration Form
  reg_title: { ne: 'नयाँ सेवाग्राही दर्ता (New Visitor Entry)', en: 'New Citizen Registration' },
  reg_subtitle: { ne: 'प्रहरी कार्यालयको सक्कल १४ स्तम्भीय ढाँचा अनुसार नागरिक अभिलेख प्रविष्टि', en: 'Record citizen visitor details according to official 14-column format' },
  reg_view_ledger: { ne: 'दर्ता पुस्तिका हेर्नुहोस्', en: 'View Visitors Register' },
  reg_submit_btn: { ne: 'दर्ता सुरक्षित गर्नुहोस्', en: 'Submit & Save Entry' },
  reg_ai_precedent_title: { ne: 'स्मार्ट सुझाव तथा पूर्व नजिर', en: 'Precedent & Suggestions' },
  reg_ai_precedent_desc: { ne: 'व्यहोरा प्रविष्ट गर्दा विगतका समान दर्ता किताब रेकर्ड र शाखा सुझाव', en: 'Auto-matches historical case records and recommended departments' },
  reg_fill_precedent: { ne: 'यो नजिर फाराममा भर्नुहोस्', en: 'Apply Precedent to Form' },

  // Follow-ups
  followup_title: { ne: 'बाँकी तथा फलो-अप व्यवस्थापन (Pending Delays & Follow-ups)', en: 'Pending Delays & Follow-up Cases' },
  followup_subtitle: { ne: 'काम नभएका, रोकिएका वा प्रक्रियामा रहेका सेवाग्राहीका केसहरूको नियमित अनुगमन', en: 'Track and resolve delayed or in-progress citizen cases' },
  followup_update_btn: { ne: 'प्रगति प्रविष्ट गर्नुहोस्', en: 'Update Follow-up Progress' },
  followup_modal_title: { ne: 'फलो-अप कार्यसम्पादन', en: 'Follow-up Resolution' },
  followup_progress_label: { ne: '१३. FOLLOW UP प्रगति / समाधान विवरण', en: '13. Follow-up Progress & Resolution' },
  followup_next_date_label: { ne: '१२. आगामी पुनः आउने मिति (BS)', en: '12. Next Visit Date (BS)' },

  // AI & Analytics
  ai_title: { ne: 'केस सेमान्टिक नजिर तथा तथ्याङ्क विश्लेषक', en: 'Case Precedents & Ledger Query' },
  ai_subtitle: { ne: 'दर्ता किताबमा आधारित ३८४-आयामिक सेमान्टिक खोजी र आधिकारिक तथ्याङ्क विश्लेषण', en: 'Semantic precedent matching and factual police logbook analytics' },
  ai_semantic_heading: { ne: 'सेमान्टिक नजिर खोजी (Semantic Precedent Matching)', en: 'Semantic Precedent Search' },
  ai_query_heading: { ne: 'तथ्याङ्कीय सोधपुछ (Factual Ledger Query)', en: 'Factual Police Logbook Q&A' },
  ai_search_btn: { ne: 'नजिर खोज्नुहोस्', en: 'Search Precedents' },
  ai_query_btn: { ne: 'तथ्याङ्क सोध्नुहोस्', en: 'Query Ledger Data' }
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: string, fallback?: string) => string;
  formatNum: (val: number | string) => string;
  formatDate: (bsDate: string, time?: string) => { date: string; time: string };
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('nagarik360_lang');
    return (saved === 'en' || saved === 'ne') ? saved : 'ne';
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('nagarik360_lang', lang);
  };

  const toggleLanguage = () => {
    setLanguage(language === 'ne' ? 'en' : 'ne');
  };

  const t = (key: string, fallback?: string): string => {
    if (translations[key]) {
      return translations[key][language] || fallback || key;
    }
    return fallback || key;
  };

  const formatNum = (val: number | string): string => {
    if (language === 'ne') {
      return toNepaliDigits(val);
    }
    return String(val);
  };

  const formatDate = (bsDate: string, time?: string) => {
    if (language === 'ne') {
      return {
        date: toNepaliDigits(bsDate || '-'),
        time: toNepaliDigits(time || '')
      };
    }
    // In English mode, convert Nepali digits in dates to ASCII
    const asciiDate = (bsDate || '-').replace(/[०-९]/g, (d) => {
      const map: Record<string, string> = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };
      return map[d] || d;
    });
    const asciiTime = (time || '').replace(/[०-९]/g, (d) => {
      const map: Record<string, string> = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };
      return map[d] || d;
    });
    return {
      date: asciiDate,
      time: asciiTime
    };
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t, formatNum, formatDate }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
