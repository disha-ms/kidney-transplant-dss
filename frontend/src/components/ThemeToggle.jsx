import React, { useState, useEffect } from 'react'
import { Sun, Moon, Laptop, ChevronDown, Check } from 'lucide-react'

export const THEME_STORAGE_KEY = 'kidney_dss_theme_preference'

export function getInitialTheme() {
  if (typeof window === 'undefined') return 'dark'
  const saved = localStorage.getItem(THEME_STORAGE_KEY)
  if (saved && ['light', 'dark', 'system'].includes(saved)) {
    return saved
  }
  return 'dark'
}

export function applyTheme(theme) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  let effectiveTheme = theme

  if (theme === 'system') {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    effectiveTheme = prefersDark ? 'dark' : 'light'
  }

  if (effectiveTheme === 'dark') {
    root.setAttribute('data-theme', 'dark')
    root.classList.add('dark')
    root.classList.remove('light')
  } else {
    root.setAttribute('data-theme', 'light')
    root.classList.remove('dark')
    root.classList.add('light')
  }
}

export default function ThemeToggle({ variant = 'compact' }) {
  const [theme, setTheme] = useState(getInitialTheme)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    applyTheme(theme)
    localStorage.setItem(THEME_STORAGE_KEY, theme)

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = () => {
      if (theme === 'system') {
        applyTheme('system')
      }
    }

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange)
    } else {
      mediaQuery.addListener(handleChange)
    }

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleChange)
      } else {
        mediaQuery.removeListener(handleChange)
      }
    }
  }, [theme])

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target.closest('.theme-switcher-container')) {
        setIsOpen(false)
      }
    }
    document.addEventListener('click', handleOutsideClick)
    return () => document.removeEventListener('click', handleOutsideClick)
  }, [])

  const options = [
    { key: 'light', label: 'Light Theme', icon: Sun, desc: 'Clean high-contrast medical daylight' },
    { key: 'dark', label: 'Dark Theme', icon: Moon, desc: 'Sleek low-glare deep charcoal/forest' },
    { key: 'system', label: 'System Default', icon: Laptop, desc: 'Follows your OS appearance setting' },
  ]

  const currentOption = options.find(o => o.key === theme) || options[0]
  const CurrentIcon = currentOption.icon

  const handleSelect = (key) => {
    setTheme(key)
    setIsOpen(false)
  }

  const toggleNext = () => {
    if (theme === 'light') setTheme('dark')
    else if (theme === 'dark') setTheme('system')
    else setTheme('light')
  }

  if (variant === 'segmented') {
    return (
      <div className="theme-segmented-group" role="group" aria-label="Theme selection">
        {options.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            className={`theme-segment-btn ${theme === key ? 'active' : ''}`}
            onClick={() => setTheme(key)}
            title={label}
            aria-pressed={theme === key}
          >
            <Icon size={14} />
            <span>{key === 'system' ? 'System' : key.charAt(0).toUpperCase() + key.slice(1)}</span>
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="theme-switcher-container">
      <div className="theme-switcher-pill">
        <button
          type="button"
          className="theme-quick-toggle-btn"
          onClick={toggleNext}
          title={`Current: ${currentOption.label}. Click to toggle theme.`}
          aria-label="Toggle light or dark theme"
        >
          <CurrentIcon size={16} className="theme-icon-pulse" />
          <span className="theme-label-text">{currentOption.label}</span>
        </button>

        <button
          type="button"
          className="theme-dropdown-arrow-btn"
          onClick={(e) => {
            e.stopPropagation()
            setIsOpen(!isOpen)
          }}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          title="Choose Appearance / Theme"
        >
          <ChevronDown size={14} className={`chevron-trans ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {isOpen && (
        <div className="theme-dropdown-menu" role="listbox">
          <div className="theme-dropdown-header">
            <span>APPEARANCE</span>
          </div>
          {options.map(({ key, label, icon: Icon, desc }) => {
            const isSelected = theme === key
            return (
              <button
                key={key}
                type="button"
                className={`theme-dropdown-item ${isSelected ? 'selected' : ''}`}
                onClick={() => handleSelect(key)}
                role="option"
                aria-selected={isSelected}
              >
                <div className="theme-item-icon-box">
                  <Icon size={16} />
                </div>
                <div className="theme-item-info">
                  <div className="theme-item-title">{label}</div>
                  <div className="theme-item-desc">{desc}</div>
                </div>
                {isSelected && <Check size={16} className="theme-check-icon" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
