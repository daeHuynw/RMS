const englishCopy = new Map([
  ['đồ uống', 'Beverages'],
  ['nước và trà', 'Water and tea'],
  ['khai vị', 'Starters'],
  ['món mở đầu', 'First courses'],
  ['món chính', 'Main Courses'],
  ['món mặn chính', 'Savory main dishes'],
  ['trà đào', 'Peach Tea'],
  ['trà đào cam sả', 'Peach tea with orange and lemongrass'],
  ['gỏi cuốn', 'Fresh Spring Rolls'],
  ['tôm thịt', 'Shrimp and meat filling'],
  ['cơm gà', 'Chicken Rice'],
  ['cơm gà hội an', 'Hội An chicken rice'],
  ['phở bò', 'Beef Pho'],
  ['phở tái nạm', 'Beef pho with rare beef and flank'],
])

export function menuEnglish(value) {
  const text = String(value ?? '')
  return englishCopy.get(text.normalize('NFC').trim().toLocaleLowerCase('vi')) ?? text
}
