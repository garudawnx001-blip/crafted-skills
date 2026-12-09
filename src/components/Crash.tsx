import { Component, type ReactNode } from 'react'

// If a page crashes, show a way out instead of a white screen.
export default class Crash extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { console.error(e) }
  render() {
    if (!this.state.failed) return this.props.children
    const reload = () => { const u = new URL(location.href); u.searchParams.set('v', String(Date.now())); location.replace(u.toString()) }
    return <div style={{ maxWidth: 460, margin: '18vh auto', padding: 24, textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>Something went wrong</h1>
      <p style={{ color: '#555', marginBottom: 20 }}>Please reload the page. If it keeps happening, message us on WhatsApp.</p>
      <button onClick={reload} style={{ padding: '12px 22px', borderRadius: 999, border: 0, background: '#2d0a7a', color: '#fff', fontSize: 16, cursor: 'pointer' }}>Reload</button>
    </div>
  }
}
