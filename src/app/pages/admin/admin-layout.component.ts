import { Component } from '@angular/core';
import { RouterModule, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterModule, RouterOutlet],
  template: `
  <div class="admin-shell">
    <aside class="sidebar">
      <div class="brand" routerLink="/admin">
        <div class="brand-dot"></div>
        <div class="brand-text">
          <div class="brand-title">Cafe Admin</div>
          <div class="brand-sub">Dashboard</div>
        </div>
      </div>

      <nav class="nav">
        <a class="nav-item"
           routerLink="/admin"
           routerLinkActive="active"
           [routerLinkActiveOptions]="{ exact: true }">
          <span class="nav-icon">▦</span>
          <span>Overview</span>
        </a>

        <a class="nav-item"
           routerLink="/admin/orders"
           routerLinkActive="active">
          <span class="nav-icon">☕</span>
          <span>Orders</span>
        </a>

        <a class="nav-item"
           routerLink="/admin/menu"
           routerLinkActive="active">
          <span class="nav-icon">📦</span>
          <span>Menu</span>
        </a>

        <a class="nav-item"
           routerLink="/admin/settings"
           routerLinkActive="active">
          <span class="nav-icon">⚙</span>
          <span>Settings</span>
        </a>
      </nav>

      <div class="sidebar-footer">
        <div class="hint">
          Analytics resets at <strong>00:00</strong> (server local time)
        </div>
      </div>
    </aside>

    <main class="main">
      <router-outlet></router-outlet>
    </main>
  </div>
  `,
  styles: [`
    .admin-shell {
      min-height: 100vh;
      display: grid;
      grid-template-columns: 260px 1fr;
      background: #0f0f10;
      color: #f3f3f3;
    }
    .sidebar {
      border-right: 1px solid rgba(255,255,255,0.06);
      background: #0c0c0d;
      padding: 18px 14px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 10px;
      border-radius: 14px;
      background: rgba(255,255,255,0.03);
      cursor: pointer;
      user-select: none;
    }
    .brand-dot {
      width: 36px;
      height: 36px;
      border-radius: 12px;
      background: #c8a97e;
      box-shadow: 0 8px 30px rgba(200,169,126,0.25);
    }
    .brand-title { font-weight: 800; letter-spacing: 0.2px; }
    .brand-sub { font-size: 12px; color: rgba(255,255,255,0.55); margin-top: 2px; }

    .nav { display: flex; flex-direction: column; gap: 8px; }
    .nav-item {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 12px;
      background: transparent;
      border: 1px solid rgba(255,255,255,0.06);
      color: rgba(255,255,255,0.8);
      cursor: pointer;
      text-decoration: none;
    }
    .nav-item:hover {
      border-color: rgba(200,169,126,0.35);
      background: rgba(200,169,126,0.06);
    }
    .nav-item.active {
      border-color: rgba(200,169,126,0.55);
      background: rgba(200,169,126,0.10);
      color: #fff;
    }
    .nav-icon { width: 22px; display: inline-flex; justify-content: center; opacity: 0.9; }

    .sidebar-footer {
      margin-top: auto;
      padding: 10px 10px;
      border-radius: 12px;
      background: rgba(255,255,255,0.03);
      border: 1px solid rgba(255,255,255,0.06);
    }
    .hint { font-size: 12px; color: rgba(255,255,255,0.7); }

    .main { padding: 22px; }

    @media (max-width: 1100px) {
      .admin-shell { grid-template-columns: 1fr; }
      .sidebar { display: none; }
      .main { padding: 14px; }
    }
  `]
})
export class AdminLayoutComponent {}