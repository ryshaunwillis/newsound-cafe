import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

type StoreHour = {
  closed: boolean;
  open: string;  // "07:00"
  close: string; // "15:00"
};

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.css',
})
export class ContactComponent implements OnInit {
  loadingHours = false;

  dayKeys: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  dayLabel: Record<DayKey, string> = {
    mon: 'Monday',
    tue: 'Tuesday',
    wed: 'Wednesday',
    thu: 'Thursday',
    fri: 'Friday',
    sat: 'Saturday',
    sun: 'Sunday',
  };

  // Default fallback so template never breaks
  storeHours: Record<DayKey, StoreHour> = {
    mon: { closed: false, open: '07:00', close: '15:00' },
    tue: { closed: false, open: '07:00', close: '15:00' },
    wed: { closed: false, open: '07:00', close: '15:00' },
    thu: { closed: false, open: '07:00', close: '17:00' },
    fri: { closed: false, open: '07:00', close: '17:00' },
    sat: { closed: false, open: '08:00', close: '15:00' },
    sun: { closed: true, open: '08:00', close: '15:00' },
  };

  async ngOnInit() {
    await this.loadHours();
  }

  async loadHours() {
    this.loadingHours = true;
    try {
      const res = await fetch('http://localhost:4242/public/settings', {
        cache: 'no-store',
      });

      if (!res.ok) throw new Error(`Failed (${res.status})`);
      const data = await res.json();

      // expects: { storeHours: { mon:{closed,open,close}, ... } }
      if (data?.storeHours && typeof data.storeHours === 'object') {
        this.storeHours = { ...this.storeHours, ...data.storeHours };
      }
    } catch (e) {
      console.warn('Could not load store hours. Using defaults.', e);
    } finally {
      this.loadingHours = false;
    }
  }

  scrollToSection(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private formatTime(time: string): string {
    if (!time) return '';
    const [hhRaw, mmRaw] = time.split(':');
    const hh = Number(hhRaw);
    const mm = Number(mmRaw || '0');

    const ampm = hh >= 12 ? 'PM' : 'AM';
    const hour12 = hh % 12 === 0 ? 12 : hh % 12;
    return mm === 0 ? `${hour12}${ampm}` : `${hour12}:${String(mm).padStart(2, '0')}${ampm}`;
  }

  formatHours(day: StoreHour | undefined | null): string {
    if (!day) return '—';
    if (day.closed) return 'Closed';
    return `${this.formatTime(day.open)}–${this.formatTime(day.close)}`;
  }
}