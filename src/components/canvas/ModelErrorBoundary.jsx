import { Component } from 'react'

/**
 * Jaring pengaman terakhir: kalau sebuah .glb "ada" tapi korup / gagal di-parse
 * (mis. butuh DracoDecoder yang belum diset), jangan biarkan seluruh canvas blank.
 * Render `fallback` (mobil prosedural) sebagai gantinya.
 */
export default class ModelErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    // Biarkan terlihat di console untuk debugging, tapi app tetap jalan.
    console.warn('[ModelErrorBoundary] gagal memuat model:', error?.message || error)
  }

  componentDidUpdate(prevProps) {
    if (
      this.state.hasError &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false })
    }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? null
    }
    return this.props.children
  }
}
