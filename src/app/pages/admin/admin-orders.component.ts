import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  templateUrl: './admin-orders.component.html',
  styleUrls: ['./admin-orders.component.css'],
})
export class AdminOrdersComponent implements OnInit, OnDestroy {
  loading = false;

  filter: 'active' | 'completed' | 'cancelled' | 'all' = 'active';
  search = '';

  page = 1;
  pageSize = 25;
  total = 0;

  orders: any[] = [];
  selectedOrder: any = null;

  private socket: any = null;

  async ngOnInit() {
    await this.fetchOrders();

    // realtime (optional)
    try {
      // @ts-ignore
      const { io } = await import('socket.io-client');
      this.socket = io('http://localhost:4242');
      this.socket.on('newOrder', async () => this.fetchOrders(true));
      this.socket.on('orderUpdated', async () => this.fetchOrders(true));
    } catch {
      // ok if not installed
    }
  }

  ngOnDestroy(): void {
    if (this.socket) this.socket.disconnect();
  }

  private getAuthHeader(): Record<string, string> {
    const token = localStorage.getItem('adminToken');
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }

  setFilter(f: typeof this.filter) {
    this.filter = f;
    this.page = 1;
    this.fetchOrders();
  }

  async fetchOrders(silent = false) {
    if (!silent) this.loading = true;

    try {
      const qs = new URLSearchParams({
        status: this.filter,
        page: String(this.page),
        pageSize: String(this.pageSize),
        search: this.search.trim(),
      });

      const res = await fetch(`http://localhost:4242/orders?${qs.toString()}`, {
        headers: { ...this.getAuthHeader() },
        cache: 'no-store',
      });

      if (!res.ok) throw new Error(`Failed: ${res.status}`);
      const data = await res.json();

      this.page = data.page;
      this.pageSize = data.pageSize;
      this.total = data.total;
      this.orders = Array.isArray(data.orders) ? data.orders : [];
    } catch (e) {
      console.error(e);
      alert('Could not load orders. Check server + token.');
    } finally {
      this.loading = false;
    }
  }

  get totalPages() {
    return Math.max(1, Math.ceil(this.total / this.pageSize));
  }

  nextPage() {
    if (this.page >= this.totalPages) return;
    this.page++;
    this.fetchOrders(true);
  }

  prevPage() {
    if (this.page <= 1) return;
    this.page--;
    this.fetchOrders(true);
  }

  onSearchChange() {
    this.page = 1;
    this.fetchOrders(true);
  }

  exportCsv() {
    const qs = new URLSearchParams({
      status: this.filter,
      search: this.search.trim(),
    });

    // open download
    window.open(`http://localhost:4242/orders/export.csv?${qs.toString()}`, '_blank');
  }

  open(order: any) {
    this.selectedOrder = order;
  }

  close() {
    this.selectedOrder = null;
  }

  countItems(order: any) {
    if (!order?.items?.length) return 0;
    return order.items.reduce((s: number, it: any) => s + (Number(it.quantity) || 0), 0);
  }

  async cancelOrder(order: any) {
    if (!confirm(`Cancel ${order.orderId}?`)) return;

    const res = await fetch(`http://localhost:4242/orders/${order._id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...this.getAuthHeader() } as Record<string, string>,
      body: JSON.stringify({ status: 'cancelled' }),
    });

    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      alert(json?.error || `Cancel failed (${res.status})`);
      return;
    }

    await this.fetchOrders(true);
    if (this.selectedOrder?._id === order._id) this.close();
  }

  async refundOrder(order: any) {
    if (!confirm(`Refund ${order.orderId}?`)) return;

    const res = await fetch(`http://localhost:4242/orders/${order._id}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...this.getAuthHeader() } as Record<string, string>,
      body: JSON.stringify({ reason: 'admin_requested' }),
    });

    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      alert(json?.error || `Refund failed (${res.status})`);
      return;
    }

    await this.fetchOrders(true);
  }
}