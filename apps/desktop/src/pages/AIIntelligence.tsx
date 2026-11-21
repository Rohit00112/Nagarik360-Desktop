import React, { useState } from 'react';
import { 
  Search, 
  Send, 
  ShieldCheck, 
  Building2, 
  User, 
  HelpCircle,
  Database,
  CheckCircle2,
  Copy,
  Check
} from 'lucide-react';
import { fetchAISuggestions, askPoliceAI } from '../lib/api';
import { AISuggestionResponse } from '../lib/types';
import { toNepaliDigits } from '../lib/nepaliDate';

export const AIIntelligence: React.FC = () => {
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
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="pb-4 border-b border-zinc-200">
        <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
          केस सेमान्टिक नजिर तथा तथ्याङ्क विश्लेषक (Case Intelligence & Analytics)
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          हस्तलिखित दर्ता किताब र डिजिटल लेजरमा आधारित ३८४-आयामिक सेमान्टिक खोजी र आधिकारिक तथ्याङ्क विश्लेषण
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Semantic Precedent Search (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                सेमान्टिक नजिर खोजी (Semantic Precedent Matching)
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                सेवाग्राहीको समस्या वा व्यहोरा प्रविष्ट गर्नुहोस्; प्रणालीले ऐतिहासिक दर्ता किताबका समान केसहरू विश्लेषण गर्दछ।
              </p>
            </div>

            <form onSubmit={handleSemanticSearch} className="flex gap-2">
              <input
                type="text"
                value={semanticQuery}
                onChange={(e) => setSemanticQuery(e.target.value)}
                placeholder="उदा: लेनदेन सम्बन्धी विवाद, नाता प्रमाणित, दुर्घटना बीमा दाबी..."
                className="flex-1 text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 placeholder:text-zinc-400"
              />
              <button
                type="submit"
                disabled={isSearching}
                className="bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-xs font-medium px-4 py-2 rounded transition flex items-center gap-1.5 shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{isSearching ? 'खोज्दै...' : 'नजिर खोज्नुहोस्'}</span>
              </button>
            </form>

            {/* Quick Chips */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 pt-1">
              <span className="text-[11px] text-zinc-400">द्रुत उदाहरण:</span>
              {[
                "लेनदेन सम्बन्धी छलफल",
                "नाता प्रमाणित सिफारिस",
                "सवारी दुर्घटना सोधपुछ",
                "नागरिकता हराएको मुचुल्का",
                "प्रहरी प्रधान भेटघाट"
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
                      <span>सिफारिस गरिएको कार्यप्रक्रिया</span>
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-200 text-zinc-800 font-medium">
                      {similarityResults.topConfidence} विश्वास्यता
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                    <div>
                      <span className="text-zinc-500">सम्बन्धित शाखा: </span>
                      <span className="font-semibold text-zinc-900">{similarityResults.recommendedDepartment}</span>
                    </div>
                    {similarityResults.recommendedOfficer && (
                      <div>
                        <span className="text-zinc-500">जिम्मेवार अधिकृत: </span>
                        <span className="font-semibold text-zinc-900">{similarityResults.recommendedOfficer}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-600 bg-white p-2 rounded border border-zinc-200/60">
                    "{similarityResults.summaryReason}"
                  </p>
                </div>

                {/* Matches List */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-zinc-700">
                    विगतका समान दर्ता किताब रेकर्डहरू ({toNepaliDigits(similarityResults.matches.length)})
                  </h3>

                  {similarityResults.matches.map((m) => (
                    <div
                      key={m.id || m.sn}
                      className="p-3 bg-white hover:bg-zinc-50 border border-zinc-200 rounded transition text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-zinc-500">#{toNepaliDigits(m.sn)}</span>
                          <span className="font-semibold text-zinc-900">{m.visitor_name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 border border-zinc-200">
                            {m.similarity_percentage}% समानता
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyPrecedent(m.sn, m.work_description)}
                            className="p-1 text-zinc-400 hover:text-zinc-700 transition"
                            title="व्यहोरा प्रतिलिपि गर्नुहोस्"
                          >
                            {copiedId === m.sn ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <p className="text-zinc-700 text-xs leading-relaxed">
                        {m.work_description}
                      </p>

                      <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1.5 border-t border-zinc-100">
                        <span>शाखा: <strong className="text-zinc-800 font-medium">{m.concerned_department}</strong></span>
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
                <span>तथ्याङ्कीय सोधपुछ (Factual Ledger Query)</span>
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                दर्ता पुस्तिकाको यथार्थ तथ्याङ्कमा आधारित प्रश्न सोध्नुहोस् (Zero-Hallucination)
              </p>
            </div>

            <form onSubmit={handleAskAI} className="space-y-2">
              <textarea
                rows={3}
                value={askQuery}
                onChange={(e) => setAskQuery(e.target.value)}
                placeholder="उदा: हाल कति वटा काम नभएका केस बाँकी छन्? वा सबैभन्दा धेरै सेवाग्राही कुन शाखामा आएका छन्?..."
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded p-2.5 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 placeholder:text-zinc-400 resize-none"
              />
              <button
                type="submit"
                disabled={isAsking}
                className="w-full bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-xs font-medium py-2 rounded transition flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isAsking ? 'विश्लेषण गर्दैछ...' : 'तथ्याङ्क सोध्नुहोस्'}</span>
              </button>
            </form>

            {qaAnswer && (
              <div className="p-3 bg-zinc-50 border border-zinc-200 rounded text-xs space-y-1.5">
                <div className="text-zinc-900 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-zinc-700" />
                  <span>प्रमाणीकृत प्रतिउत्तर:</span>
                </div>
                <p className="text-zinc-700 leading-relaxed text-xs">
                  {qaAnswer}
                </p>
              </div>
            )}

            <div className="pt-3 border-t border-zinc-100 text-[11px] text-zinc-500 space-y-1.5">
              <p className="font-semibold text-zinc-700">सुरक्षा तथा गोपनीयता मापदण्ड:</p>
              <ul className="list-disc list-inside space-y-1 text-zinc-500">
                <li>कुनै पनि नागरिकको व्यक्तिगत विवरण बाह्य सर्भरमा जाँदैन।</li>
                <li>प्रणाली स्थानीय LAN तथा pgvector डेटाबेसमै सञ्चालन हुन्छ।</li>
                <li>सम्पूर्ण खोज तथा विश्लेषण अडिट लगमा सुरक्षित गरिन्छ।</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
