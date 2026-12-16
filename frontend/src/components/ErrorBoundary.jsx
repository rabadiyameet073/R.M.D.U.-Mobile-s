import React from 'react';

/**
 * Catches a render error in one part of the page so the rest keeps working.
 *
 * Without this, any component that throws (a missing field in an API payload,
 * say) unmounts the whole React tree and the visitor gets a blank screen.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.reset = this.reset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[RMDU] UI error:', error, info?.componentStack);
  }

  componentDidUpdate(prevProps) {
    // A new route is a fresh start: clear the error when the key changes.
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.reset();
    }
  }

  reset() {
    this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    if (this.props.silent) return null;
    return (
      <div className="data-state" role="alert">
        <p className="data-state-label">Something went wrong while showing this page.</p>
        <button type="button" className="button" onClick={this.reset}>
          Try again
        </button>
      </div>
    );
  }
}
