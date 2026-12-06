import 'package:flutter_test/flutter_test.dart';
import 'package:restaurant_pos/core/services/api_service.dart';

void main() {
  group('ApiService POS vertical scoping', () {
    test('normalizes vertical parameter for all POS terminals', () {
      expect(ApiService.mapVerticalParam('restaurant'), 'restaurant');
      expect(ApiService.mapVerticalParam('retail'), 'retail');
      expect(ApiService.mapVerticalParam('pharmacy'), 'pharmacy');
      expect(ApiService.mapVerticalParam('grocery'), 'grocery');
      expect(ApiService.mapVerticalParam('wholesaler'), 'wholesale');
      expect(ApiService.mapVerticalParam('WHOLESALER'), 'wholesale');
      expect(ApiService.mapVerticalParam(' b2b '), 'wholesale');
    });

    test('buildProductsUri passes vertical query param for catalog fetch', () {
      final restaurantUri = ApiService.buildProductsUri(
        baseUrl: 'http://localhost:4000/api/',
        businessType: 'restaurant',
        page: 1,
        limit: 500,
      );
      expect(restaurantUri.path, '/api/v1/products');
      expect(restaurantUri.queryParameters['vertical'], 'restaurant');
      expect(restaurantUri.queryParameters['status'], 'ACTIVE');
      expect(restaurantUri.queryParameters['limit'], '500');

      final wholesaleUri = ApiService.buildProductsUri(
        baseUrl: 'http://localhost:4000/api',
        businessType: 'wholesaler',
        page: 2,
        limit: 200,
      );
      expect(wholesaleUri.queryParameters['vertical'], 'wholesale');
      expect(wholesaleUri.queryParameters['page'], '2');

      final retailUri = ApiService.buildProductsUri(
        baseUrl: 'http://localhost:4000/api',
        businessType: 'retail',
      );
      expect(retailUri.queryParameters['vertical'], 'retail');

      final pharmacyUri = ApiService.buildProductsUri(
        baseUrl: 'http://localhost:4000/api',
        businessType: 'pharmacy',
      );
      expect(pharmacyUri.queryParameters['vertical'], 'pharmacy');

      final groceryUri = ApiService.buildProductsUri(
        baseUrl: 'http://localhost:4000/api',
        businessType: 'grocery',
      );
      expect(groceryUri.queryParameters['vertical'], 'grocery');
    });

    test('buildProductsUri preserves vertical param during barcode search', () {
      final lookupUri = ApiService.buildProductsUri(
        baseUrl: 'http://localhost:4000/api',
        businessType: 'pharmacy',
        limit: 15,
        activeOnly: false,
        search: 'PHM-001',
      );
      expect(lookupUri.queryParameters['search'], 'PHM-001');
      expect(lookupUri.queryParameters['vertical'], 'pharmacy');
      expect(lookupUri.queryParameters.containsKey('status'), isFalse);
    });

    test('isSellableProduct excludes inactive and raw ingredients', () {
      expect(
        ApiService.isSellableProduct({
          'status': 'ACTIVE',
          'productType': 'STANDARD',
          'category': {'name': 'Burgers'},
        }),
        isTrue,
      );
      expect(
        ApiService.isSellableProduct({
          'status': 'INACTIVE',
          'productType': 'STANDARD',
        }),
        isFalse,
      );
      expect(
        ApiService.isSellableProduct({
          'status': 'ACTIVE',
          'productType': 'RAW_MATERIAL',
        }),
        isFalse,
      );
      expect(
        ApiService.isSellableProduct({
          'status': 'ACTIVE',
          'productType': 'STANDARD',
          'category': {'name': 'Raw Ingredients'},
        }),
        isFalse,
      );
    });
  });
}
