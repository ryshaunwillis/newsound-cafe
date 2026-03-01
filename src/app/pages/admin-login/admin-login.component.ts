import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-login.component.html',
  styleUrls: ['./admin-login.component.css'],
})
export class AdminLoginComponent {
  username = '';
  password = '';

  loading = false;
  errorMessage = '';
  showPassword = false;

  constructor(private router: Router) {}

  async login() {
    if (this.loading) return;

    this.errorMessage = '';
    this.loading = true;

    try {
      const response = await fetch('http://localhost:4242/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: this.username.trim(),
          password: this.password,
        }),
      });

      if (!response.ok) {
        this.errorMessage = 'Invalid username or password.';
        return;
      }

      const data = await response.json();
      localStorage.setItem('adminToken', data.token);

      // ✅ Angular Router navigation
      await this.router.navigate(['/admin']);
    } catch (err) {
      this.errorMessage = 'Server not reachable. Make sure the backend is running.';
    } finally {
      this.loading = false;
    }
  }
}