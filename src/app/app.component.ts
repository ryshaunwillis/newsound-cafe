import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router, NavigationEnd, RouterOutlet, RouterModule } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { NgIf } from '@angular/common';
import { filter } from 'rxjs/operators';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [NavbarComponent, RouterOutlet, RouterModule, NgIf],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit, OnDestroy {
  private sub?: Subscription;

  title = 'newsound-cafe';
  currentYear = new Date().getFullYear();

  showNavbar = true;

  constructor(private router: Router) {}

  ngOnInit(): void {
    this.sub = this.router.events
  .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
  .subscribe((e) => {
    const url = e.urlAfterRedirects || e.url || '';
    const hiddenRoutes = ['/admin', '/admin-login', '/kitchen'];
    this.showNavbar = !hiddenRoutes.some((r) => url.startsWith(r));
  });
}

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    document.body.classList.remove('no-page-padding');
  }
}
  