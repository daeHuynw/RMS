const storageKey = 'rms-language'
const messages = new Map()
const listeners = new Set()
let language = 'vi'

try {
  if (globalThis.localStorage?.getItem(storageKey) === 'en') language = 'en'
} catch {
  // Language switching still works when storage is unavailable.
}

export function getLanguage() {
  return language
}

export function getLocale() {
  return language === 'en' ? 'en-US' : 'vi-VN'
}

export function addMessages(entries) {
  Object.entries(entries).forEach(([key, value]) => messages.set(key, value))
}

export function translate(key, params = {}) {
  const entry = messages.get(key)
  const template = entry?.[language] ?? key
  return template.replace(/\{(\w+)\}/g, (match, name) => String(params[name] ?? match))
}

export function onLanguageChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setLanguage(value) {
  if (!['vi', 'en'].includes(value) || value === language) return
  language = value
  try {
    globalThis.localStorage?.setItem(storageKey, language)
  } catch {
    // Apply the selection for the current page.
  }
  syncDocumentLanguage()
  listeners.forEach((listener) => listener())
}

function syncDocumentLanguage() {
  if (globalThis.document) document.documentElement.lang = language
}

syncDocumentLanguage()
