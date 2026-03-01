import { Component } from '@angular/core';
import { CartService } from '../../services/cart.service';
import { RouterModule } from '@angular/router';
import { ActivatedRoute } from '@angular/router';


@Component({
  selector: 'app-success',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './success.component.html',
  styleUrls: ['./success.component.css']
})
export class SuccessComponent {

  orderId: string | null = null;

constructor(
  private cartService: CartService,
  private route: ActivatedRoute
) {
  this.cartService.clearCart();
  this.orderId = this.route.snapshot.queryParamMap.get('orderId');
}

}
