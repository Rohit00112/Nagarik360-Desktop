import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface QueryErrorBannerProps {
  message?: string | null;
  onRetry?: () => void;
}

export const QueryErrorBanner: React.FC<QueryErrorBannerProps> = ({ message, onRetry }) => {
  const { language } = useLanguage();
  if (!message) return null;

  return (
    <div
      role="alert"
      className="p-3 rounded-lg bg-crimson-50 border border-crimson-200 text-crimson-900 text-xs flex flex-wrap items-center justify-between gap-2 no-print"
    >
      <div className="flex items-center gap-2 font-medium">
        <AlertCircle className="w-4 h-4 text-crimson-700 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-crimson-300 hover:bg-crimson-100 font-semibold text-crimson-900"
        >
          <RefreshCw className="w-3 h-3" aria-hidden="true" />
          <span>{language === 'ne' ? 'पुनः प्रयास' : 'Retry'}</span>
        </button>
      )}
    </div>
  );
};
