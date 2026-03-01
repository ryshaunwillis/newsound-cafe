import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart.service';

@Component({
  selector: 'app-order',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './order.component.html',
  styleUrls: ['./order.component.css']
})
export class OrderComponent {

  customerName = '';
  phone = '';
  orderType = 'pickup';
    removingItem: any = null;


  constructor(public cartService: CartService) {}


  removeWithAnimation(item: any) {
    this.removingItem = item;

    setTimeout(() => {
      this.cartService.removeItem(item);
      this.removingItem = null;
    }, 300);
  }

  async submitOrder() {

    const items = this.cartService.getItems();
    const total = this.cartService.getTotal();

    if (items.length === 0) {
      return;
    }

    const response = await fetch(
      'http://localhost:4242/create-checkout-session',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          total,
          customerName: this.customerName,
          phone: this.phone,
          orderType: this.orderType
        })
      }
    );

    const data = await response.json();

    if (!data.url) {
      console.error('Stripe session URL missing');
      return;
    }

    window.location.href = data.url;
  }

increaseQty(item: any) {
  item.quantity++;
  item.total = item.price * item.quantity;
}

decreaseQty(item: any) {
  if (item.quantity > 1) {
    item.quantity--;
    item.total = item.price * item.quantity;
  } else {
    this.removeWithAnimation(item);
  }
}

}