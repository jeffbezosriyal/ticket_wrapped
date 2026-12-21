import React from 'react';

/**
 * Top-level React error boundary styled to match TicketWrapped's editorial theme.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#09090b] text-[#fff8eb] flex flex-col items-center justify-center p-6 text-center font-mono">
          <div className="text-[#ff4d9d] text-xl font-bold mb-2">Projector Jammed!</div>
          <p className="text-sm text-white/75 mb-4 max-w-md">{this.state.message}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-[#b8ff2c] text-black font-bold border-2 border-black"
          >
            Reload Reel
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
