import React, { useState } from 'react';
import { 
  Sparkles, 
  Search, 
  Send, 
  ShieldCheck, 
  Building2, 
  User, 
  ArrowRight, 
  BrainCircuit, 
  HelpCircle,
  Database
} from 'lucide-react';
import { fetchAISuggestions, askPoliceAI } from '../lib/api';
import { AISuggestionResponse } from '../lib/types';
import { toNepaliDigits } from '../lib/nepaliDate';

export const AIIntelligence: React.FC = () => {
  const [semanticQuery, setSemanticQuery] = useState('');
  const [similarityResults, setSimilarityResults] = useState<AISuggestionResponse | null>(null);
  const [isSearching, setIsSearching] = useState(false);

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

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Title Banner */}
      <div className="pb-2 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-600" />
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            ए.आई. सेमान्टिक इन्टेलिजेन्स तथा नजिर खोजी (AI Precedent Intelligence)
          </h1>
        </div>
        <p className="text-xs text-slate-500 mt-0.5">
          हस्तलिखित दर्ता किताब र डिजिटल लेजरमा आधारित ३८४-आयामिक सेमान्टिक समानता विश्लेषण र शाखा सिफारिस
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Semantic Similarity Search (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-indigo-600" />
                <span>सेमान्टिक नजिर खोजी (Semantic Case Similarity)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                सेवाग्राहीको समस्या वा व्यहोरा प्रविष्ट गर्नुहोस्, प्रणालीले विगतका दर्ता किताबका समान घटनाहरू खोज्नेछ।
              </p>
            </div>

            <form onSubmit={handleSemanticSearch} className="flex gap-2">
              <input
                type="text"
                value={semanticQuery}
                onChange={(e) => setSemanticQuery(e.target.value)}
                placeholder="उदा: लेनदेन सम्बन्धी विवाद, नाता प्रमाणित, दुर्घटना बीमा दाबी..."
                className="flex-1 text-xs border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-indigo-600"
              />
              <button
                type="submit"
                disabled={isSearching}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400 text-white text-xs font-semibold px-4 py-2 rounded-lg shadow-sm transition flex items-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{isSearching ? 'खोज्दै...' : 'समानता खोज्नुहोस्'}</span>
              </button>
            </form>

            {/* Quick Chips */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
              <span className="font-medium">द्रुत उदाहरणहरू:</span>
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
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-0.5 rounded transition"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Similarity Results */}
            {similarityResults && (
              <div className="mt-4 pt-4 border-t border-slate-200 space-y-4 animate-in fade-in">
                {/* Recommendation Banner */}
                <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-indigo-600" />
                      <span>सिफारिस गरिएको कार्यप्रक्रिया:</span>
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      {similarityResults.topConfidence} Confidence
                    </span>
                  </div>

                  <div className="text-xs text-indigo-900 font-semibold">
                    सम्बन्धित शाखा: {similarityResults.recommendedDepartment}
                  </div>
                  {similarityResults.recommendedOfficer && (
                    <div className="text-xs text-indigo-800">
                      जिम्मेवार अधिकृत: {similarityResults.recommendedOfficer}
                    </div>
                  )}
                  <p className="text-[11px] text-indigo-700 italic">
                    "{similarityResults.summaryReason}"
                  </p>
                </div>

                {/* Matches List */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-slate-800">
                    विगतका समान दर्ता किताब रेकर्डहरू ({toNepaliDigits(similarityResults.matches.length)})
                  </h4>

                  {similarityResults.matches.map((m) => (
                    <div
                      key={m.id || m.sn}
                      className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          दर्ता क्र.सं. {toNepaliDigits(m.sn)} — {m.visitor_name}
                        </span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                          {m.similarity_percentage}% समानता
                        </span>
                      </div>

                      <p className="text-slate-700">
                        {m.work_description}
                      </p>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                        <span>शाखा: {m.concerned_department}</span>
                        <span className="font-semibold text-emerald-700">{m.work_status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Zero-Hallucination Factual Q&A Assistant (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-slate-900 text-white p-5 rounded-xl border border-slate-800 shadow-md space-y-4">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2 text-indigo-300">
                <Database className="w-4 h-4 text-indigo-400" />
                <span>तथ्याङ्कीय प्रशासकीय सोधपुछ (Factual Police Q&A)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                दर्ता पुस्तिकाको यथार्थ तथ्याङ्कमा आधारित प्रश्न सोध्नुहोस् (Zero-Hallucination)
              </p>
            </div>

            <form onSubmit={handleAskAI} className="space-y-2">
              <textarea
                rows={3}
                value={askQuery}
                onChange={(e) => setAskQuery(e.target.value)}
                placeholder="उदा: हाल कति वटा काम नभएका केस बाँकी छन्? वा सबैभन्दा धेरै सेवाग्राही कुन शाखामा आएका छन्?..."
                className="w-full text-xs bg-slate-800 border border-slate-700 text-white rounded-lg p-2.5 outline-none focus:border-indigo-400"
              />
              <button
                type="submit"
                disabled={isAsking}
                className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white text-xs font-semibold py-2 rounded-lg transition flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isAsking ? 'विश्लेषण गर्दैछ...' : 'तथ्याङ्क सोध्नुहोस्'}</span>
              </button>
            </form>

            {qaAnswer && (
              <div className="p-3.5 bg-slate-800/80 border border-slate-700 rounded-lg text-xs space-y-2 animate-in fade-in">
                <div className="text-indigo-300 font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  <span>प्रमाणीकृत प्रतिउत्तर:</span>
                </div>
                <p className="text-slate-200 leading-relaxed">
                  {qaAnswer}
                </p>
              </div>
            )}

            <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
              <p className="font-semibold text-slate-300">सुरक्षा तथा गोपनीयता मापदण्ड:</p>
              <ul className="list-disc list-inside space-y-0.5 text-slate-400">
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
