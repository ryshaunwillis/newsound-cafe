import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
@Component({
  selector: 'app-home',
  standalone: true,
  templateUrl: './home.component.html',
  imports: [CommonModule],
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {

  images = [
    'assets/menu/image1.png',
    'assets/menu/image2.jpg',
    'assets/menu/image3.jpg',
    'assets/menu/image4.jpg',
  ];

  currentIndex = 0;

  ngOnInit() {
    setInterval(() => {
      this.currentIndex =
        (this.currentIndex + 1) % this.images.length;
    }, 5000); // 5 seconds per image
  }
}