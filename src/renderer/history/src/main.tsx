import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'

// On macOS the window is transparent with native vibrancy; the glass styles
// only activate (transparent body) when this class is present.
if (navigator.userAgent.includes('Mac OS X')) {
  document.body.classList.add('platform-darwin')
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
