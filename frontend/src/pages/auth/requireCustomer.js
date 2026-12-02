import { requireRoles } from '../../auth.js'

export async function requireCustomer(options) {
  return requireRoles(['CUSTOMER', 'ADMIN'], options)
}
