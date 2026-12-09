import { Product } from '../entities/Product';
import { ProductRepository } from '../repositories/ProductRepository';

export class GetProductByBarcode {
  constructor(private repository: ProductRepository) {}

  async execute(barcode: string): Promise<Product | null> {
    return this.repository.getByBarcode(barcode);
  }
}