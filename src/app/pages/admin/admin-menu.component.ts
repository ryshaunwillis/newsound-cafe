import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

type MenuForm = {
  _id?: string;
  name: string;
  description: string;
  category: string;
  price: number | null;
  imageUrl: string;
  isActive: boolean;
  outOfStock: boolean;
  sortOrder: number | null;
};

@Component({
  selector: 'app-admin-menu',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-menu.component.html',
  styleUrls: ['./admin-menu.component.css'],
})
export class AdminMenuComponent implements OnInit {
  loading = false;

  q = '';
  category = '';
  active: '' | 'true' | 'false' = '';

  items: any[] = [];
  categories: string[] = [];

  // modal
  showModal = false;
  saving = false;

  form: MenuForm = this.blankForm();

  ngOnInit(): void {
    this.fetchItems();
  }

  private blankForm(): MenuForm {
    return {
      name: '',
      description: '',
      category: 'Uncategorized',
      price: null,
      imageUrl: '',
      isActive: true,
      outOfStock: false,
      sortOrder: 0,
    };
  }

  private getAuthHeader(): Record<string, string> {
    const token = localStorage.getItem('adminToken');
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  async fetchItems() {
    this.loading = true;
    try {
      const qs = new URLSearchParams({
        q: this.q.trim(),
        category: this.category.trim(),
        active: this.active,
      });

      const res = await fetch(`http://localhost:4242/admin/menu-items?${qs.toString()}`, {
        headers: { ...this.getAuthHeader() },
        cache: 'no-store',
      });

      if (!res.ok) throw new Error(`Failed: ${res.status}`);
      const data = await res.json();
      this.items = Array.isArray(data) ? data : [];

      const set = new Set<string>();
      for (const it of this.items) if (it?.category) set.add(it.category);
      this.categories = Array.from(set).sort((a, b) => a.localeCompare(b));
    } catch (e) {
      console.error(e);
      alert('Could not load menu items.');
    } finally {
      this.loading = false;
    }
  }

  openCreate() {
    this.form = this.blankForm();
    this.showModal = true;
  }

  openEdit(item: any) {
    this.form = {
      _id: item._id,
      name: item.name || '',
      description: item.description || '',
      category: item.category || 'Uncategorized',
      price: typeof item.price === 'number' ? item.price : Number(item.price || 0),
      imageUrl: item.imageUrl || '',
      isActive: item.isActive !== false,
      outOfStock: !!item.outOfStock,
      sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : Number(item.sortOrder || 0),
    };
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
    this.saving = false;
  }

  async save() {
    if (!this.form.name.trim()) {
      alert('Name is required.');
      return;
    }
    if (this.form.price === null || isNaN(Number(this.form.price))) {
      alert('Price is required.');
      return;
    }

    this.saving = true;

    try {
      const isEdit = !!this.form._id;
      const url = isEdit
        ? `http://localhost:4242/admin/menu-items/${this.form._id}`
        : `http://localhost:4242/admin/menu-items`;

      const res = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { ...this.getAuthHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: this.form.name,
          description: this.form.description,
          category: this.form.category,
          price: Number(this.form.price),
          imageUrl: this.form.imageUrl,
          isActive: this.form.isActive,
          outOfStock: this.form.outOfStock,
          sortOrder: Number(this.form.sortOrder || 0),
        }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.error || `Save failed (${res.status})`);
      }

      this.closeModal();
      await this.fetchItems();
    } catch (e: any) {
      console.error(e);
      alert(e?.message || 'Save failed');
    } finally {
      this.saving = false;
    }
  }

  async toggleActive(item: any) {
    const res = await fetch(`http://localhost:4242/admin/menu-items/${item._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...this.getAuthHeader() },
      body: JSON.stringify({ isActive: !item.isActive }),
    });

    if (res.ok) await this.fetchItems();
    else alert('Failed to update item');
  }

  async toggleStock(item: any) {
    const res = await fetch(`http://localhost:4242/admin/menu-items/${item._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...this.getAuthHeader() },
      body: JSON.stringify({ outOfStock: !item.outOfStock }),
    });

    if (res.ok) await this.fetchItems();
    else alert('Failed to update item');
  }

  async remove(item: any) {
    if (!confirm(`Delete "${item.name}"?`)) return;

    const res = await fetch(`http://localhost:4242/admin/menu-items/${item._id}`, {
      method: 'DELETE',
      headers: { ...this.getAuthHeader() },
    });

    if (res.ok) await this.fetchItems();
    else alert('Delete failed');
  }

  money(n: any) {
    const v = Number(n);
    if (isNaN(v)) return '$0.00';
    return `$${v.toFixed(2)}`;
  }
}