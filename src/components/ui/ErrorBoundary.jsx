import { Component } from "react";

// A bug in one screen must never leave a blank page: show a plain message and a way back.
export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error, info) { console.error("UI error", error, info?.componentStack); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto mt-16 max-w-md rounded-lg border border-red-200 bg-red-50 p-6 text-center">
        <h2 className="text-danger">Something went wrong on this screen</h2>
        <p className="mt-2 text-[14px]">Your saved work is safe. Reload the page to continue.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 min-h-[44px] rounded-md bg-primary px-4 py-2 font-semibold text-white">Reload</button>
      </div>
    );
  }
}
