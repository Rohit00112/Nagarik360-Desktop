import React, { useState } from 'react';
import { 
  Search, 
  Send, 
  ShieldCheck, 
  Database, 
  CheckCircle2, 
  Copy, 
  Check 
} from 'lucide-react';
import { fetchAISuggestions, askPoliceAI } from '../lib/api';
import { AISuggestionResponse } from '../lib/types';
import { useLanguage } from '../context/LanguageContext';
import { PageWatermark } from '../components/common/PageWatermark';

export const AIIntelligence: React.FC = () => {
  const { language, t, formatNum } = useLanguage();
  const [semanticQuery, setSemanticQuery] = useState('');
  const [similarityResults, setSimilarityResults] = useState<AISuggestionResponse | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const [askQuery, setAskQuery] = useState('');
  const [qaAnswer, setQaAnswer] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);

  const handleSemanticSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!semanticQuery.trim()) return;

    setIsSearching(true);
    const res = await fetchAISuggestions(semanticQuery);
    setSimilarityResults(res);
    setIsSearching(false);
  };

  const handleAskAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!askQuery.trim()) return;

    setIsAsking(true);
    const res = await askPoliceAI(askQuery);
    setQaAnswer(res.answer);
    setIsAsking(false);
  };

  const handleCopyPrecedent = (sn: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(sn);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 font-sans relative min-h-[600px]">
      <PageWatermark />
      {/* Page Header */}
      <div className="pb-4 border-b border-zinc-200">
        <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
          {t('ai_title')}
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          {t('ai_subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Semantic Precedent Search (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                {t('ai_semantic_heading')}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {language === 'ne' 
                  ? 'सेवाग्राहीको समस्या वा व्यहोरा प्रविष्ट गर्नुहोस्; प्रणालीले ऐतिहासिक दर्ता किताबका समान केसहरू विश्लेषण गर्दछ।' 
                  : 'Enter visitor problem or statement to discover similar precedents in the physical ledger.'}
              </p>
            </div>

            <form onSubmit={handleSemanticSearch} className="flex gap-2">
              <input
                type="text"
                value={semanticQuery}
                onChange={(e) => setSemanticQuery(e.target.value)}
                placeholder={language === 'ne' ? 'उदा: लेनदेन सम्बन्धी विवाद, नाता प्रमाणित, दुर्घटना बीमा दाबी...' : 'e.g. Property dispute, relationship verification, lost ID certificate...'}
                className="flex-1 text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 placeholder:text-zinc-400"
              />
              <button
                type="submit"
                disabled={isSearching}
                className="bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white text-xs font-medium px-4 py-2 rounded transition flex items-center gap-1.5 shrink-0 shadow-xs"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{isSearching ? (language === 'ne' ? 'खोज्दै...' : 'Searching...') : t('ai_search_btn')}</span>
              </button>
            </form>

            {/* Quick Chips */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 pt-1">
              <span className="text-[11px] text-zinc-400">{language === 'ne' ? 'द्रुत उदाहरण:' : 'Examples:'}</span>
              {[
                language === 'ne' ? "लेनदेन सम्बन्धी छलफल" : "Financial transaction dispute",
                language === 'ne' ? "नाता प्रमाणित सिफारिस" : "Relationship verification letter",
                language === 'ne' ? "सवारी दुर्घटना सोधपुछ" : "Vehicle accident inquiry",
                language === 'ne' ? "नागरिकता हराएको मुचुल्का" : "Lost citizenship report",
                language === 'ne' ? "प्रहरी प्रधान भेटघाट" : "Senior officer appointment"
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setSemanticQuery(chip)}
                  className="bg-zinc-100 hover:bg-zinc-200 text-zinc-700 px-2 py-0.5 rounded text-[11px] transition"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Similarity Results */}
            {similarityResults && (
              <div className="mt-4 pt-4 border-t border-zinc-200 space-y-4">
                {/* Recommendation Summary */}
                <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-zinc-700" />
                      <span>{language === 'ne' ? 'सिफारिस गरिएको कार्यप्रक्रिया' : 'Recommended Action'}</span>
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-200 text-zinc-800 font-medium">
                      {similarityResults.topConfidence} Confidence
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                    <div>
                      <span className="text-zinc-500">{t('col_9_dept')}: </span>
                      <span className="font-semibold text-zinc-900">{similarityResults.recommendedDepartment}</span>
                    </div>
                    {similarityResults.recommendedOfficer && (
                      <div>
                        <span className="text-zinc-500">{language === 'ne' ? 'जिम्मेवार अधिकृत:' : 'Officer:'} </span>
                        <span className="font-semibold text-zinc-900">{similarityResults.recommendedOfficer}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-600 bg-white p-2 rounded border border-zinc-200/60 font-normal">
                    "{similarityResults.summaryReason}"
                  </p>
                </div>

                {/* Matches List */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-zinc-700">
                    {language === 'ne' 
                      ? `विगतका समान दर्ता किताब रेकर्डहरू (${formatNum(similarityResults.matches.length)})` 
                      : `Matching Historical Ledger Records (${formatNum(similarityResults.matches.length)})`}
                  </h3>

                  {similarityResults.matches.map((m) => (
                    <div
                      key={m.id || m.sn}
                      className="p-3 bg-white hover:bg-zinc-50 border border-zinc-200 rounded transition text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-zinc-500">#{formatNum(m.sn)}</span>
                          <span className="font-semibold text-zinc-900">{m.visitor_name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 border border-zinc-200">
                            {formatNum(m.similarity_percentage)}% {language === 'ne' ? 'समानता' : 'match'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyPrecedent(m.sn, m.work_description)}
                            className="p-1 text-zinc-400 hover:text-zinc-700 transition"
                            title={language === 'ne' ? 'व्यहोरा प्रतिलिपि गर्नुहोस्' : 'Copy description'}
                          >
                            {copiedId === m.sn ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <p className="text-zinc-700 text-xs leading-relaxed font-normal">
                        {m.work_description}
                      </p>

                      <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1.5 border-t border-zinc-100">
                        <span>{t('col_9_dept')}: <strong className="text-zinc-800 font-medium">{m.concerned_department}</strong></span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          m.work_status === 'काम भएको' 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/50' 
                            : 'bg-zinc-100 text-zinc-700'
                        }`}>
                          {m.work_status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Factual Ledger Query (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                <Database className="w-4 h-4 text-zinc-700" />
                <span>{t('ai_query_heading')}</span>
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {language === 'ne' 
                  ? 'दर्ता पुस्तिकाको आधिकारिक तथ्याङ्कमा आधारित विश्लेषणात्मक प्रश्न सोध्नुहोस्' 
                  : 'Ask analytical questions based on official visitor register records.'}
              </p>
            </div>

            <form onSubmit={handleAskAI} className="space-y-2">
              <textarea
                rows={3}
                value={askQuery}
                onChange={(e) => setAskQuery(e.target.value)}
                placeholder={language === 'ne' ? 'उदा: हाल कति वटा काम नभएका केस बाँकी छन्? वा सबैभन्दा धेरै सेवाग्राही कुन शाखामा आएका छन्?...' : 'e.g. How many pending cases remain? Which department received the most visitors today?...'}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded p-2.5 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 placeholder:text-zinc-400 resize-none font-normal"
              />
              <button
                type="submit"
                disabled={isAsking}
                className="w-full bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white text-xs font-medium py-2 rounded transition flex items-center justify-center gap-1.5 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isAsking ? (language === 'ne' ? 'विश्लेषण गर्दैछ...' : 'Analyzing...') : t('ai_query_btn')}</span>
              </button>
            </form>

            {qaAnswer && (
              <div className="p-3 bg-zinc-50 border border-zinc-200 rounded text-xs space-y-1.5">
                <div className="text-zinc-900 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-zinc-700" />
                  <span>{language === 'ne' ? 'प्रमाणीकृत प्रतिउत्तर:' : 'Verified Answer:'}</span>
                </div>
                <p className="text-zinc-700 leading-relaxed text-xs font-normal">
                  {qaAnswer}
                </p>
              </div>
            )}

            <div className="pt-3 border-t border-zinc-100 text-[11px] text-zinc-500 space-y-1.5">
              <p className="font-semibold text-zinc-700">{language === 'ne' ? 'सुरक्षा तथा गोपनीयता मापदण्ड:' : 'Security & Privacy Standards:'}</p>
              <ul className="list-disc list-inside space-y-1 text-zinc-500 font-normal">
                <li>{language === 'ne' ? 'कुनै पनि नागरिकको व्यक्तिगत विवरण बाह्य सर्भरमा जाँदैन।' : 'No citizen data is transmitted to external servers.'}</li>
                <li>{language === 'ne' ? 'प्रणाली पूर्ण रूपमा प्रहरी कार्यालयको स्थानीय सुरक्षित प्रणालीमै सञ्चालन हुन्छ।' : 'Runs strictly within the local departmental secure environment.'}</li>
                <li>{language === 'ne' ? 'सम्पूर्ण खोज तथा विश्लेषण अडिट लगमा सुरक्षित गरिन्छ।' : 'All queries are logged in the tamper-proof audit trail.'}</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
