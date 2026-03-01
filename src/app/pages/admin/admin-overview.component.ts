import { Component } from '@angular/core';
import { AdminComponent } from '../admin/admin.component';

@Component({
  selector: 'app-admin-overview',
  standalone: true,
  imports: [AdminComponent],
  template: `<app-admin></app-admin>`
})
export class AdminOverviewComponent {}