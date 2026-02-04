import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

function formatError(err) {
  if (!err) return String(err);
  const msg = err.message || String(err);
  const stack = err.stack || '';
  return stack ? `${msg}\n\n${stack}` : msg;
}

function ErrorFallback({ error }) {
  const full = formatError(error);
  return (
    <div style={{ padding: '2rem', maxWidth: '640px', margin: '0 auto', color: '#fafafa' }}>
      <h1 style={{ color: '#d4af37', marginBottom: '1rem' }}>Something went wrong</h1>
      <pre style={{ background: '#18181b', padding: '1rem', borderRadius: '8px', overflow: 'auto', fontSize: '0.8rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
        {full}
      </pre>
    </div>
  );
}

class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) return <ErrorFallback error={this.state.error} />;
    return this.props.children;
  }
}

const root = document.getElementById('root');
if (root) {
  try {
    ReactDOM.createRoot(root).render(
      <React.StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </React.StrictMode>
    );
  } catch (err) {
    const msg = err?.message ?? String(err);
    const stack = err?.stack ?? '';
    const full = stack ? `${msg}\n\n${stack}` : msg;
    root.innerHTML = `
      <div style="padding:2rem;max-width:640px;margin:0 auto;color:#fafafa;">
        <h1 style="color:#d4af37;">Startup error</h1>
        <pre style="background:#18181b;padding:1rem;border-radius:8px;overflow:auto;font-size:0.8rem;white-space:pre-wrap;word-break:break-word;">${full.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
      </div>
    `;
  }
}
