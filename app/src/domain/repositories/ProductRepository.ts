import { Product } from '../entities/Product';

export interface ProductRepository {
  getByBarcode(barcode: string): Promise<Product | null>;
}