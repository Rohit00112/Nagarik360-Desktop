import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {
      hasError: true,
    };
  }

  componentDidCatch(): void {
    // Handled gracefully via recovery view
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full bg-white rounded-xl border border-crimson-200 shadow-md p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-crimson-50 border border-crimson-200 mx-auto flex items-center justify-center text-crimson-700">
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold text-police-950">
                प्रणालीमा प्राविधिक समस्या देखियो
              </h1>
              <p className="text-xs text-zinc-700 mt-1">
                अपेक्षित कार्य पूरा हुन सकेन। तपाईंको सुरक्षित अभिलेखहरू सुरक्षित छन्, कृपया प्रणाली पुनः लोड गर्नुहोस्।
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-police-700 hover:bg-police-800 text-white text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>प्रणाली पुनः लोड गर्नुहोस्</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
