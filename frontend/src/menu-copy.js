import { menuCourses } from './menu-catalog.js'

const englishCopy = new Map([
  ['đồ uống', 'Beverages'],
  ['nước và trà', 'Water and tea'],
  ['khai vị', 'Starters'],
  ['món mở đầu', 'First courses'],
  ['món chính', 'Main Courses'],
  ['món mặn chính', 'Savory main dishes'],
  ['trà đào cam sả', 'Peach tea with orange and lemongrass'],
  ['tôm thịt', 'Shrimp and meat filling'],
  ['cơm gà hội an', 'Hội An chicken rice'],
  ['phở tái nạm', 'Beef pho with rare beef and flank'],
])

const dishNotes = new Map()
const copyKey = (value) => String(value ?? '').normalize('NFC').trim().toLocaleLowerCase('vi')
for (const { dishes } of menuCourses) {
  for (const dish of dishes) {
    const [vi, en] = dish.names
    englishCopy.set(copyKey(vi), en)
    dishNotes.set(copyKey(vi), dish)
  }
}

export function menuEnglish(value) {
  const text = String(value ?? '')
  return englishCopy.get(copyKey(text)) ?? text
}

export function dishDescription(item, detailed = false) {
  const description = item.description?.trim() ?? ''
  const note = dishNotes.get(copyKey(item.name))
  if (note && copyKey(note.storedDescription) === copyKey(description)) {
    return detailed ? note.detail : note.summary
  }
  return [description, menuEnglish(description)]
}
