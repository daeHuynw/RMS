import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { diningTransitionKey, isDiningPath } from './src/dining-transition.js'

const backend = process.env.RMS_VITE_BACKEND || 'http://127.0.0.1:8080'

// Vite phục vụ HTML/CSS/JS và chuyển /api + /ws sang backend cổng 8080.
export default defineConfig({
  plugins: [{
    name: 'rms-dining-arrival',
    transformIndexHtml(_html, { path }) {
      if (!isDiningPath(path)) return
      return [
        {
          tag: 'style',
          injectTo: 'head-prepend',
          children: `html.dining-arrival-pending::before {
            content: "RMS"; position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center;
            background: #201416; color: #f7f1e7; pointer-events: none;
            font: 600 clamp(1.8rem, 4vw, 2.9rem)/1 "Times New Roman", serif; letter-spacing: .16em;
          }`,
        },
        {
          tag: 'script',
          injectTo: 'head-prepend',
          children: `try {
            if (sessionStorage.getItem(${JSON.stringify(diningTransitionKey)}) === location.href &&
                !matchMedia('(prefers-reduced-motion: reduce)').matches) {
              document.documentElement.classList.add('dining-arrival-pending');
              setTimeout(() => document.documentElement.classList.remove('dining-arrival-pending'), 2000);
            }
          } catch {}`,
        },
      ]
    },
  }],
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
        login: resolve(import.meta.dirname, 'login.html'),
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
        adminReviews: resolve(import.meta.dirname, 'admin/reviews.html'),
        adminSettings: resolve(import.meta.dirname, 'admin/settings.html'),
        adminAudit: resolve(import.meta.dirname, 'admin/audit.html'),
      },
    },
  },
})
