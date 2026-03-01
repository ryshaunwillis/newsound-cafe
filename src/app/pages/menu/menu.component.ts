import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart.service';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.css']
})
export class MenuComponent implements OnInit {

  constructor(public cartService: CartService) {}

  menuItems: any[] = [];
  loading = true;
  
  async ngOnInit() {
    const response = await fetch('http://localhost:4242/menu');
    this.menuItems = await response.json();
    this.loading = false;
  }

  addToCart(item: any) {

    if (!item.selectedSize) {
      alert('Please select a size');
      return;
    }

    let finalPrice = item.selectedSize.price;
    let selectedAddOns = item.selectedAddOns || [];

    selectedAddOns.forEach((addon: any) => {
      finalPrice += addon.price;
    });

    this.cartService.addToCart({
      name: item.name,
      size: item.selectedSize.label,
      price: finalPrice,
      quantity: 1,
      addOns: selectedAddOns
    });

    item.selectedSize = null;
    item.selectedAddOns = [];

    item.justAdded = true;

    setTimeout(() => {
      item.justAdded = false;
    }, 600);
  }

  toggleAddOn(item: any, addon: any) {

    if (!item.selectedAddOns) {
      item.selectedAddOns = [];
    }

    const exists = item.selectedAddOns.find((a: any) => a.name === addon.name);

    if (exists) {
      item.selectedAddOns = item.selectedAddOns.filter(
        (a: any) => a.name !== addon.name
      );
    } else {
      item.selectedAddOns.push(addon);
    }
  }

  getCategories(): string[] {
    return [...new Set(this.menuItems.map(item => item.category))];
  }

  selectedCategory: string = 'All';

  getFilteredItems() {
    if (this.selectedCategory === 'All') {
      return this.menuItems;
    }
    return this.menuItems.filter(
      item => item.category === this.selectedCategory
    );
  }

  calculatePreviewPrice(item: any): number {
  if (!item.selectedSize) return 0;

  let total = item.selectedSize.price;

  if (item.selectedAddOns) {
    item.selectedAddOns.forEach((addon: any) => {
      total += addon.price;
    });
  }

  return total;
}

}