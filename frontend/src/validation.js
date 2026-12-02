import { addMessages, onLanguageChange, translate } from './i18n.js'

addMessages({
  'invalid.required': { vi: 'Vui lòng điền trường này.', en: 'Complete this field.' },
  'invalid.email': { vi: 'Nhập địa chỉ email hợp lệ.', en: 'Enter a valid email address.' },
  'invalid.short': { vi: 'Nhập ít nhất {limit} ký tự.', en: 'Enter at least {limit} characters.' },
  'invalid.long': { vi: 'Nhập tối đa {limit} ký tự.', en: 'Enter at most {limit} characters.' },
  'invalid.min': { vi: 'Nhập giá trị từ {limit} trở lên.', en: 'Enter a value of at least {limit}.' },
  'invalid.max': { vi: 'Nhập giá trị không vượt quá {limit}.', en: 'Enter a value no greater than {limit}.' },
  'invalid.format': { vi: 'Kiểm tra định dạng của giá trị này.', en: 'Check the format of this value.' },
})

const localized = new WeakSet()

function update(field) {
  field.setCustomValidity('')
  const state = field.validity
  if (state.valid) return

  const [key, limit] = state.valueMissing ? ['required']
    : state.typeMismatch && field.type === 'email' ? ['email']
    : state.tooShort ? ['short', field.minLength]
    : state.tooLong ? ['long', field.maxLength]
    : state.rangeUnderflow ? ['min', field.min]
    : state.rangeOverflow ? ['max', field.max]
    : ['format']
  field.setCustomValidity(translate(`invalid.${key}`, { limit }))
}

document.addEventListener('invalid', ({ target }) => {
  if (target.validity.customError && !localized.has(target)) return
  localized.add(target)
  update(target)
}, true)

document.addEventListener('input', ({ target }) => {
  if (localized.has(target)) update(target)
})

onLanguageChange(() => {
  document.querySelectorAll('input, select, textarea').forEach((field) => {
    if (localized.has(field)) update(field)
  })
})
