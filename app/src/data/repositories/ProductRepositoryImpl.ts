import { Product } from '../../domain/entities/Product';
import { ProductRepository } from '../../domain/repositories/ProductRepository';
import { API_BASE_URL } from '../api/apiClient';

export class ProductRepositoryImpl implements ProductRepository {
  async getByBarcode(barcode: string): Promise<Product | null> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch(`${API_BASE_URL}/products/${barcode}`, {
        signal: controller.signal,
      });
      if (response.status === 404) {
        return null;
      }
      const json = await response.json();
      return json.product as Product;
    } catch {
      throw new Error('API_UNREACHABLE');
    } finally {
      clearTimeout(timeoutId);
    }
  }
}