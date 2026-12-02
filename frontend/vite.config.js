import { defineConfig } from 'vite'
import { resolve } from 'node:path'

const backend = process.env.RMS_VITE_BACKEND || 'http://127.0.0.1:8080'

// Vite phục vụ HTML/CSS/JS và chuyển /api + /ws sang backend cổng 8080.
export default defineConfig({
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: backend,
        changeOrigin: true,
      },
      '/ws': {
        target: backend,
        changeOrigin: true,
        ws: true,
      },
    },
  },
  build: {
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        home: resolve(import.meta.dirname, 'home.html'),
        register: resolve(import.meta.dirname, 'register.html'),
        profile: resolve(import.meta.dirname, 'profile.html'),
        menu: resolve(import.meta.dirname, 'menu.html'),
        cart: resolve(import.meta.dirname, 'cart.html'),
        reservations: resolve(import.meta.dirname, 'reservations.html'),
        myOrders: resolve(import.meta.dirname, 'my-orders.html'),
        qr: resolve(import.meta.dirname, 'qr.html'),
        staffTables: resolve(import.meta.dirname, 'staff/tables.html'),
        staffOrders: resolve(import.meta.dirname, 'staff/orders.html'),
        staffReservations: resolve(import.meta.dirname, 'staff/reservations.html'),
        kitchen: resolve(import.meta.dirname, 'kitchen/index.html'),
        adminDashboard: resolve(import.meta.dirname, 'admin/dashboard.html'),
        adminUsers: resolve(import.meta.dirname, 'admin/users.html'),
        adminMenu: resolve(import.meta.dirname, 'admin/menu.html'),
        adminCategories: resolve(import.meta.dirname, 'admin/categories.html'),
        adminTables: resolve(import.meta.dirname, 'admin/tables.html'),
        adminDiscounts: resolve(import.meta.dirname, 'admin/discounts.html'),
        adminSettings: resolve(import.meta.dirname, 'admin/settings.html'),
        adminAudit: resolve(import.meta.dirname, 'admin/audit.html'),
      },
    },
  },
})
