import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    let message = 'Something went wrong while loading this view.';
    if (error?.message) {
      try {
        const parsed = JSON.parse(error.message);
        message = parsed.error || message;
      } catch {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  componentDidCatch(error) {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f4f6fa] flex items-center justify-center p-6">
          <div className="card-surface max-w-md w-full p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#fef3f2] text-[#b42318] flex items-center justify-center mx-auto">
              <AlertTriangle size={22} />
            </div>
            <h1 className="text-lg font-semibold text-[#0f172a]">Unexpected error</h1>
            <p className="text-sm text-[#475569] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-3d inline-flex items-center gap-2 px-4 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-xl"
            >
              <RotateCcw size={15} />
              <span>Reload MedVault</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
