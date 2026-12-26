import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { getInitialTheme, applyTheme } from './components/ThemeToggle.jsx'

// Apply initial theme immediately to prevent any flash of incorrect theme
applyTheme(getInitialTheme())

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

