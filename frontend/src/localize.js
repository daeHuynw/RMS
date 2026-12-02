import { getLanguage, onLanguageChange } from './i18n.js'

const bindings = new WeakMap()
const selector = '[data-en], [data-en-placeholder], [data-en-label], [data-en-title], [data-localized]'

const escape = (value) => String(value ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;')

export function translated(vi, en = vi) {
  return getLanguage() === 'en' ? en : vi
}

// Mark only application-owned copy. API data and form values are never scanned for translations.
export function copy(vi, en) {
  return `<span data-en="${escape(en)}">${escape(vi)}</span>`
}

export function setCopy(element, vi, en = vi) {
  if (!element) return
  bindings.set(element, { vi, en })
  element.setAttribute('data-localized', '')
  apply(element)
}

export function showCopy(element, value) {
  if (Array.isArray(value)) setCopy(element, ...value)
  else setCopy(element, value ?? '')
}

const originals = new WeakMap()

function apply(element) {
  const english = getLanguage() === 'en'
  const binding = bindings.get(element)
  if (binding) {
    const value = english ? binding.en : binding.vi
    const text = String(typeof value === 'function' ? value() : value)
    if (element.textContent !== text) element.textContent = text
  } else if (element.hasAttribute('data-en')) {
    if (!originals.has(element)) originals.set(element, element.textContent)
    const text = english ? element.getAttribute('data-en') : originals.get(element)
    if (element.textContent !== text) element.textContent = text
  }
  for (const [marker, attribute] of [
    ['data-en-placeholder', 'placeholder'], ['data-en-label', 'aria-label'], ['data-en-title', 'title'],
  ]) {
    if (!element.hasAttribute(marker)) continue
    const original = `data-vi-${attribute}`
    if (!element.hasAttribute(original)) element.setAttribute(original, element.getAttribute(attribute) ?? '')
    element.setAttribute(attribute, english ? element.getAttribute(marker) : element.getAttribute(original))
  }
}

function localize(root) {
  if (root.matches?.(selector)) apply(root)
  root.querySelectorAll?.(selector).forEach(apply)
}

if (globalThis.document) {
  const start = () => {
    localize(document)
    onLanguageChange(() => localize(document))
    new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach(localize)
      }
    }).observe(document.documentElement, { childList: true, subtree: true })
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true })
  else start()
}
