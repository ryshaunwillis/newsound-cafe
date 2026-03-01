import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { io } from 'socket.io-client';

type KitchenView = 'all' | 'pending' | 'preparing' | 'ready';

@Component({
  selector: 'app-kitchen',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './kitchen.component.html',
  styleUrls: ['./kitchen.component.css']
})
export class KitchenComponent implements OnInit, OnDestroy {

  orders: any[] = [];
  loading = true;

  view: KitchenView = 'all';

  socket: any;
  selectedOrder: any = null;

  audio = new Audio('/assets/notification.mp3');
  private timerId: any = null;

  async ngOnInit() {
    await this.fetchOrders();

    // refresh the “age” chips every minute
    this.timerId = setInterval(() => {
      this.orders = [...this.orders];
    }, 60000);

    this.socket = io('http://localhost:4242');

    /**
     * IMPORTANT:
     * Your server often emits `newOrder` as an orderId string (not the full order).
     * So we simply play sound + refetch active orders.
     */
    this.socket.on('newOrder', async () => {
      this.playSound();
      await this.fetchOrders(true);
    });

    this.socket.on('orderUpdated', async (updatedOrder: any) => {
      // Keep UI responsive, but also safe: update locally if possible
      this.handleOrderUpdate(updatedOrder);
    });
  }

  ngOnDestroy(): void {
    if (this.socket) this.socket.disconnect();
    if (this.timerId) clearInterval(this.timerId);
  }

  setView(v: KitchenView) {
    this.view = v;
  }

  get visibleOrders(): any[] {
    if (this.view === 'all') return this.orders;
    return this.orders.filter(o => (o?.orderStatus || '').toLowerCase() === this.view);
  }

  get pendingOrders(): any[] {
    return this.visibleOrders.filter(o => (o?.orderStatus || '').toLowerCase() === 'pending');
  }

  get preparingOrders(): any[] {
    return this.visibleOrders.filter(o => (o?.orderStatus || '').toLowerCase() === 'preparing');
  }

  get readyOrders(): any[] {
    return this.visibleOrders.filter(o => (o?.orderStatus || '').toLowerCase() === 'ready');
  }

  trackByOrderId(_i: number, order: any) {
    return order?._id || order?.orderId || _i;
  }

  async refresh() {
    await this.fetchOrders(true);
  }

  private getAuthHeader() {
    const token = localStorage.getItem('adminToken');
    return { Authorization: token ? `Bearer ${token}` : '' };
  }

  async fetchOrders(markNewestAsNew = false) {
    this.loading = true;

    const response = await fetch(
      `http://localhost:4242/orders?status=active`,
      {
        headers: this.getAuthHeader(),
        cache: 'no-store'
      }
    );

    const data = await response.json();
    const list = Array.isArray(data) ? data : [];

    // mark the most recent order “new” (if requested)
    if (markNewestAsNew && list.length > 0) {
      // newest is first if server sorts desc; if not, we’ll sort after
      list[0].isNew = true;
    }

    this.orders = list;
    this.sortOrdersOldestFirst();
    this.loading = false;
  }

  sortOrdersOldestFirst() {
    this.orders.sort((a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }

  handleOrderUpdate(updatedOrder: any) {
    if (!updatedOrder?._id) return;

    // Remove if done/cancelled
    const status = (updatedOrder.orderStatus || '').toLowerCase();
    if (status === 'completed' || status === 'cancelled') {
      this.orders = this.orders.filter(o => o._id !== updatedOrder._id);
      if (this.selectedOrder?._id === updatedOrder._id) this.selectedOrder = null;
      return;
    }

    const index = this.orders.findIndex(o => o._id === updatedOrder._id);
    if (index !== -1) {
      this.orders[index] = { ...this.orders[index], ...updatedOrder };
    } else {
      // If it’s newly active and not present, add it
      this.orders.unshift({ ...updatedOrder, isNew: true });
    }

    // keep oldest-first in columns
    this.sortOrdersOldestFirst();
  }

  playSound() {
    this.audio.currentTime = 0;
    this.audio.play().catch(() => {});
  }

  open(order: any) {
    order.isNew = false;
    this.selectedOrder = order;
  }

  close() {
    this.selectedOrder = null;
  }

  getOrderAge(order: any): number {
    const now = new Date().getTime();
    const created = new Date(order.createdAt).getTime();
    return Math.max(0, Math.floor((now - created) / 60000));
  }

  countItems(order: any): number {
    if (!order?.items?.length) return 0;
    return order.items.reduce((sum: number, it: any) => sum + (Number(it.quantity) || 0), 0);
  }

  async setStatus(order: any, status: 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled') {
    const response = await fetch(
      `http://localhost:4242/orders/${order._id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeader()
        },
        body: JSON.stringify({ status })
      }
    );

    if (!response.ok) {
      console.error('Kitchen status update failed:', response.status);
      return;
    }

    const updated = await response.json();
    this.handleOrderUpdate(updated);
  }
}