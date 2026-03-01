import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart } from 'chart.js/auto';
import { io } from 'socket.io-client';
import { FormsModule } from '@angular/forms';

type DateRange = 'today' | '7d' | '30d' | 'all';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.css']
})
export class AdminComponent implements OnInit, OnDestroy {

  orders: any[] = [];
  analytics: any = {};

  loading = true;
  currentFilter: 'active' | 'completed' | 'cancelled' | 'all' = 'active';

  dateRange: DateRange = 'today';
  searchTerm = '';

  socket: any;
  chart: Chart | null = null;

  private midnightTimeoutId: any = null;

  async ngOnInit() {
    await this.refreshAll();
    this.initializeSocket();
    this.scheduleMidnightRefresh(); // ✅ refresh at 00:00 (local machine time)
  }

  ngOnDestroy(): void {
    if (this.socket) {
      this.socket.disconnect();
    }
    if (this.midnightTimeoutId) {
      clearTimeout(this.midnightTimeoutId);
    }
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
  }

  get currentFilterLabel(): string {
    switch (this.currentFilter) {
      case 'active': return 'Active Orders';
      case 'completed': return 'Completed Orders';
      case 'cancelled': return 'Cancelled Orders';
      case 'all': return 'All Orders';
      default: return 'Orders';
    }
  }

  get filteredOrders(): any[] {
    const term = (this.searchTerm || '').trim().toLowerCase();
    if (!term) return this.orders;

    return this.orders.filter(o => {
      const hay = [
        o?.orderId,
        o?.customerName,
        o?.phone
      ].filter(Boolean).join(' ').toLowerCase();

      return hay.includes(term);
    });
  }

  get nextResetLabel(): string {
    const now = new Date();
    const next = new Date(now);
    next.setDate(now.getDate() + 1);
    next.setHours(0, 0, 0, 0);
    return next.toLocaleString();
  }

  setDateRange(range: DateRange) {
    this.dateRange = range;
    this.fetchAnalytics();
  }

  onSearchChange() {
    // keeps UI reactive; no server call required
  }

  trackByOrderId(_index: number, order: any) {
    return order?._id || order?.orderId || _index;
  }

  statusClass(status: string) {
    const s = (status || '').toLowerCase();
    if (s === 'pending') return 'status-pending';
    if (s === 'preparing') return 'status-preparing';
    if (s === 'ready') return 'status-ready';
    if (s === 'completed') return 'status-completed';
    if (s === 'cancelled') return 'status-cancelled';
    return '';
  }

  initializeSocket() {
    this.socket = io('http://localhost:4242');

    this.socket.on('newOrder', async () => {
      await this.fetchOrders();
      await this.fetchAnalytics();
    });

    this.socket.on('orderUpdated', async () => {
      await this.fetchOrders();
      await this.fetchAnalytics();
    });
  }

  // Auth
  getAuthHeader() {
    const token = localStorage.getItem('adminToken');
    return { Authorization: `Bearer ${token}` };
  }

  async refreshAll() {
    await this.fetchOrders();
    await this.fetchAnalytics();
  }

  async fetchOrders() {
    this.loading = true;

    const response = await fetch(
      `http://localhost:4242/orders?status=${this.currentFilter}`,
      {
        headers: this.getAuthHeader(),
        cache: 'no-store'
      }
    );

    if (!response.ok) {
      console.error('Orders fetch failed:', response.status);
      this.orders = [];
      this.loading = false;
      return;
    }

    const data = await response.json();
    this.orders = Array.isArray(data) ? data : [];
    this.loading = false;
  }

  async fetchAnalytics() {
    // ✅ tell backend which range we want.
    // Backend should compute “today” based on SERVER local midnight if you want “machine running website”
    const response = await fetch(
      `http://localhost:4242/analytics?range=${this.dateRange}`,
      { headers: this.getAuthHeader() }
    );

    if (!response.ok) {
      console.error('Analytics fetch failed:', response.status);
      return;
    }

    this.analytics = await response.json();

    // Optional “active orders” fallback if backend doesn’t provide it
    if (typeof this.analytics.activeOrders !== 'number') {
      const active = this.orders.filter(o => ['pending', 'preparing', 'ready'].includes((o?.orderStatus || '').toLowerCase()));
      this.analytics.activeOrders = active.length;
    }

    // Optional avgTicket fallback
    if (typeof this.analytics.avgTicket !== 'number') {
      const totalOrders = Number(this.analytics.totalOrders || 0);
      const rev = Number(this.analytics.revenue || 0);
      this.analytics.avgTicket = totalOrders > 0 ? Math.round((rev / totalOrders) * 100) / 100 : 0;
    }

    this.createRevenueChart();
  }

  createRevenueChart() {
    const canvas = document.getElementById('revenueChart') as HTMLCanvasElement;
    if (!canvas) return;

    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }

    // Prefer hourly if provided, else fall back to byDay
    const hourly = Array.isArray(this.analytics.revenueByHour) ? this.analytics.revenueByHour : null;
    const byDay = Array.isArray(this.analytics.revenueByDay) ? this.analytics.revenueByDay : null;

    const labels =
      hourly?.map((d: any) => d._id) ||
      byDay?.map((d: any) => d._id) ||
      [];

    const data =
      hourly?.map((d: any) => d.total) ||
      byDay?.map((d: any) => d.total) ||
      [];

    this.chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Revenue ($)',
          data,
          tension: 0.3,
          pointRadius: 2
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: true }
        },
        scales: {
          y: { beginAtZero: true }
        }
      }
    });
  }

  changeFilter(filter: any) {
    this.currentFilter = filter;
    this.fetchOrders();
  }

  async updateStatus(order: any, newStatus: string) {
    const response = await fetch(
      `http://localhost:4242/orders/${order._id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeader()
        },
        body: JSON.stringify({ status: newStatus })
      }
    );

    if (!response.ok) {
      console.error('Status update failed:', response.status);
      return;
    }

    await this.refreshAll();
  }

  async archiveCompleted() {
    const response = await fetch(
      'http://localhost:4242/orders/archive-completed',
      {
        method: 'POST',
        headers: this.getAuthHeader()
      }
    );

    if (!response.ok) {
      console.error('Archive failed:', response.status);
      return;
    }

    await this.refreshAll();
  }

  /**
   * ✅ “Reset at midnight” behavior (local machine time)
   * At the next 00:00, refresh analytics and reschedule again.
   */
  private scheduleMidnightRefresh() {
    if (this.midnightTimeoutId) {
      clearTimeout(this.midnightTimeoutId);
    }

    const now = new Date();
    const next = new Date(now);
    next.setDate(now.getDate() + 1);
    next.setHours(0, 0, 0, 50); // small buffer (00:00:50) so backend has crossed midnight too

    const ms = next.getTime() - now.getTime();

    this.midnightTimeoutId = setTimeout(async () => {
      await this.refreshAll();
      this.scheduleMidnightRefresh();
    }, ms);
  }
}