import { api } from '../../api.js'
import { menuCourseIndex, menuCourses, menuSearchText } from '../../menu-catalog.js'

async function addMissingDishes() {
  const [categories, items] = await Promise.all([api('/admin/categories'), api('/admin/menu')])
  const courseById = new Map(categories.map(({ id, name }) => [id, menuCourseIndex(name)]))
  const existing = menuCourses.map(() => new Set())
  for (const { name, categoryId } of items) {
    existing[courseById.get(categoryId)]?.add(menuSearchText(name))
  }

  let added = 0
  for (const [index, course] of menuCourses.entries()) {
    const missing = course.dishes.filter(({ names }) => !existing[index].has(menuSearchText(names[0])))
    if (!missing.length) continue

    const candidates = categories.filter(({ id }) => courseById.get(id) === index)
    const category = candidates.find(({ active }) => active) ?? candidates[0] ?? await api('/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name: course.names[0], description: course.intro[0] }),
    })

    for (const { names, storedDescription, price } of missing) {
      await api('/admin/menu', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: category.id,
          name: names[0],
          description: storedDescription,
          price,
          status: 'AVAILABLE',
        }),
      })
      added += 1
    }
  }
  return added
}

export function importDiningMenu() {
  // Serialize repeat imports from tabs on the same RMS origin.
  return navigator.locks
    ? navigator.locks.request('rms-menu-import', addMissingDishes)
    : addMissingDishes()
}
