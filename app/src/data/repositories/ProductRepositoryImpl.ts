import { Product } from '../../domain/entities/Product';
import { ProductRepository } from '../../domain/repositories/ProductRepository';
import { API_BASE_URL } from '../api/apiClient';

export class ProductRepositoryImpl implements ProductRepository {
  async getByBarcode(barcode: string): Promise<Product | null> {
    try {
      const response = await fetch(`${API_BASE_URL}/products/${barcode}`);
      if (response.status === 404) {
        return null;
      }
      const json = await response.json();
      return json.product as Product;
    } catch {
      return null;
    }
  }
}