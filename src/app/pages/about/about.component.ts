import { Component } from '@angular/core';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [],
  templateUrl: './about.component.html',
  styleUrl: './about.component.css'
})
export class AboutComponent {
  galleryImages = [
    'assets/about/image6.png',
    'assets/about/image7.png',
    'assets/about/image8.png',
    'assets/about/image9.png'
  ];

  currentSlide = 0;

  next() {
    this.currentSlide =
      (this.currentSlide + 1) % this.galleryImages.length;
  }

  prev() {
    this.currentSlide =
      (this.currentSlide - 1 + this.galleryImages.length) %
      this.galleryImages.length;
  }

}
