import { Component } from "react";

// Last-resort safety net: if a page throws while rendering, show a message
// inside the normal layout instead of a blank site. It does not replace fixing
// the bug — the error is still logged to the console.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Page crashed:", error, info?.componentStack);
  }

  componentDidUpdate(prevProps) {
    // Navigating to another page clears the error.
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="container py-5 text-center" role="alert">
        <h1 className="h3 fw-bold">Something went wrong on this page</h1>
        <p className="text-muted">Please reload the page. If it keeps happening, try again later.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </main>
    );
  }
}
