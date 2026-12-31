import { Component, type ReactNode } from 'react'

/** If a screen crashes, show a calm message with a way back instead of a blank window. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    console.error('Screen crashed:', error, info.componentStack)
  }
  render() {
    if (!this.state.error) return this.props.children
    const e = this.state.error
    return (
      <div style={{ height: '100vh', display: 'grid', placeItems: 'center', background: '#0e1014', color: '#e6e8ee', font: '14px system-ui' }}>
        <div style={{ maxWidth: 520, padding: 28, textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 8px' }}>Something went wrong</h2>
          <p style={{ color: '#8d94a3' }}>Your songs and service are safe. Press Reload to carry on. If it happens again, please send us the message below.</p>
          <pre style={{ textAlign: 'left', background: '#1d2027', padding: 12, borderRadius: 6, whiteSpace: 'pre-wrap', maxHeight: 140, overflow: 'auto', fontSize: 12 }}>{e.message}</pre>
          <button onClick={() => location.reload()} style={{ padding: '9px 22px', borderRadius: 6, border: 0, background: '#e9a93a', color: '#1b1204', fontWeight: 700, cursor: 'pointer' }}>Reload</button>
        </div>
      </div>
    )
  }
}
