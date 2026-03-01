import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class CartService {

  private items: any[] = [];

  constructor() {
    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
      this.items = JSON.parse(savedCart);
    }
  }

  private saveCart() {
    localStorage.setItem('cart', JSON.stringify(this.items));
  }

  addToCart(item: any) {

    const existingItem = this.items.find(i => i.name === item.name);

    if (existingItem) {
      existingItem.quantity += 1;
    } else {
      this.items.push({
        ...item,
        quantity: 1
      });
    }

    this.saveCart();
  }

  getItems() {
    return this.items;
  }

  getTotal() {
    return this.items.reduce((total, item) =>
      total + (item.price * item.quantity), 0);
  }

  removeItem(item: any) {
    this.items = this.items.filter(i => i.name !== item.name);
    this.saveCart();
  }

  clearCart() {
    this.items = [];
    this.saveCart();
  }

  getItemCount() {
    return this.items.reduce((count, item) =>
      count + item.quantity, 0);
  }

}
