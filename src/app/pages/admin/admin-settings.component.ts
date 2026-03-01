import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

type StoreHour = {
  closed: boolean;
  open: string;   // "07:00"
  close: string;  // "15:00"
};

type AdminSettings = {
  taxRate: number; // 0.1025
  autoArchiveDays: number; // 7, 14, etc
  notifications: {
    smsEnabled: boolean;
    emailEnabled: boolean;
  };
  kitchen: {
    overdueMinutes: number;
    soundEnabled: boolean;
  };
  storeHours: Record<DayKey, StoreHour>;
};

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-settings.component.html',
  styleUrls: ['./admin-settings.component.css'],
})
export class AdminSettingsComponent implements OnInit {
  loading = false;
  saving = false;

  dayKeys: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  dayLabel: Record<DayKey, string> = {
    mon: 'Mon',
    tue: 'Tue',
    wed: 'Wed',
    thu: 'Thu',
    fri: 'Fri',
    sat: 'Sat',
    sun: 'Sun',
  };

  // IMPORTANT: not null so template bindings never crash
  settings: AdminSettings = {
    taxRate: 0,
    autoArchiveDays: 7,
    notifications: {
      smsEnabled: false,
      emailEnabled: false,
    },
    kitchen: {
      overdueMinutes: 15,
      soundEnabled: true,
    },
    storeHours: {
      mon: { closed: false, open: '07:00', close: '15:00' },
      tue: { closed: false, open: '07:00', close: '15:00' },
      wed: { closed: false, open: '07:00', close: '15:00' },
      thu: { closed: false, open: '07:00', close: '17:00' },
      fri: { closed: false, open: '07:00', close: '17:00' },
      sat: { closed: false, open: '08:00', close: '15:00' },
      sun: { closed: true, open: '08:00', close: '15:00' },
    },
  };

  async ngOnInit() {
    await this.load();
  }

  private getAuthHeader(): Record<string, string> {
    const token = localStorage.getItem('adminToken');
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }

  async load() {
    this.loading = true;
    try {
      const res = await fetch(`http://localhost:4242/admin/settings`, {
        headers: { ...this.getAuthHeader() },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Failed: ${res.status}`);
      const data = await res.json();

      // merge safely so missing fields don’t break UI
      this.settings = {
        ...this.settings,
        ...data,
        notifications: { ...this.settings.notifications, ...(data?.notifications || {}) },
        kitchen: { ...this.settings.kitchen, ...(data?.kitchen || {}) },
        storeHours: { ...this.settings.storeHours, ...(data?.storeHours || {}) },
      };
    } catch (e) {
      console.error(e);
      alert('Could not load settings.');
    } finally {
      this.loading = false;
    }
  }

  async save() {
    this.saving = true;
    try {
      const res = await fetch(`http://localhost:4242/admin/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...this.getAuthHeader() },
        body: JSON.stringify(this.settings),
      });
      if (!res.ok) throw new Error(`Failed: ${res.status}`);
      const updated = await res.json();

      this.settings = {
        ...this.settings,
        ...updated,
        notifications: { ...this.settings.notifications, ...(updated?.notifications || {}) },
        kitchen: { ...this.settings.kitchen, ...(updated?.kitchen || {}) },
        storeHours: { ...this.settings.storeHours, ...(updated?.storeHours || {}) },
      };

      alert('Settings saved.');
    } catch (e) {
      console.error(e);
      alert('Save failed.');
    } finally {
      this.saving = false;
    }
  }
}