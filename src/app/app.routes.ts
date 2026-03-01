import { Routes } from '@angular/router';

import { HomeComponent } from './pages/home/home.component';
import { MenuComponent } from './pages/menu/menu.component';
import { OrderComponent } from './pages/order/order.component';
import { AboutComponent } from './pages/about/about.component';
import { ContactComponent } from './pages/contact/contact.component';
import { SuccessComponent } from './pages/success/success.component';

import { AdminLoginComponent } from './pages/admin-login/admin-login.component';
import { PrivacyPolicyComponent } from './pages/privacy-policy/privacy-policy.component';
import { TermsComponent } from './pages/terms/terms.component';
import { KitchenComponent } from './pages/kitchen/kitchen.component';

// ✅ Admin layout + pages
import { AdminLayoutComponent } from './pages/admin/admin-layout.component';
import { AdminOverviewComponent } from './pages/admin/admin-overview.component';
import { AdminOrdersComponent } from './pages/admin/admin-orders.component';
import { AdminMenuComponent } from './pages/admin/admin-menu.component';
import { AdminSettingsComponent } from './pages/admin/admin-settings.component';

// ✅ Guard
import { adminAuthGuard } from './guards/admin-auth.guard';

export const routes: Routes = [
  // Public
  { path: '', component: HomeComponent },
  { path: 'menu', component: MenuComponent },
  { path: 'order', component: OrderComponent },
  { path: 'about', component: AboutComponent },
  { path: 'contact', component: ContactComponent },
  { path: 'success', component: SuccessComponent },

  // Legal
  { path: 'privacy-policy', component: PrivacyPolicyComponent },
  { path: 'terms-and-conditions', component: TermsComponent },

  // Admin login
  { path: 'admin-login', component: AdminLoginComponent },

  // ✅ Admin (Protected) + child routes
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [adminAuthGuard],
    children: [
      { path: '', component: AdminOverviewComponent },       // /admin
      { path: 'orders', component: AdminOrdersComponent },   // /admin/orders
      { path: 'menu', component: AdminMenuComponent },       // /admin/menu
      { path: 'settings', component: AdminSettingsComponent } // /admin/settings
    ]
  },

  // Kitchen (Protected)
  { path: 'kitchen', component: KitchenComponent, canActivate: [adminAuthGuard] },

  // Fallback
  { path: '**', redirectTo: '' }
];