import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:restaurant_pos/core/models/menu_item.dart';
import 'package:restaurant_pos/core/providers/pos_provider.dart';
import 'package:restaurant_pos/features/grocery_pos/models/grocery_product.dart';
import 'package:restaurant_pos/features/grocery_pos/providers/grocery_provider.dart';
import 'package:restaurant_pos/features/pharmacy_pos/models/medicine_model.dart';
import 'package:restaurant_pos/features/pharmacy_pos/providers/pharmacy_provider.dart';
import 'package:restaurant_pos/features/retail_pos/models/retail_product.dart';
import 'package:restaurant_pos/features/retail_pos/providers/retail_provider.dart';
import 'package:restaurant_pos/features/wholesaler_pos/providers/wholesaler_provider.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('RetailProvider stock guard', () {
    test('blocks zero-stock products and enforces stock cap in cart and checkout', () async {
      final provider = RetailProvider();
      const zeroItem = RetailProduct(
        id: 'r-0',
        name: 'Mouse',
        nameBn: 'মাউস',
        unit: 'pcs',
        unitBn: 'পিস',
        price: 350,
        costPrice: 200,
        stock: 0,
        category: 'Electronics',
        sku: 'PRD-0',
        barcode: '000',
        imageUrl: '',
      );
      const limitedItem = RetailProduct(
        id: 'r-2',
        name: 'Keyboard',
        nameBn: 'কিবোর্ড',
        unit: 'pcs',
        unitBn: 'পিস',
        price: 800,
        costPrice: 500,
        stock: 2,
        category: 'Electronics',
        sku: 'PRD-2',
        barcode: '222',
        imageUrl: '',
      );
      const serviceItem = RetailProduct(
        id: 'r-svc',
        name: 'Setup Service',
        nameBn: 'সার্ভিস',
        unit: 'svc',
        unitBn: 'সার্ভিস',
        price: 150,
        costPrice: 0,
        stock: 0,
        category: 'Service',
        sku: 'SVC-1',
        barcode: '333',
        imageUrl: '',
        trackInventory: false,
      );

      expect(provider.addToCart(zeroItem), isFalse);
      expect(provider.cart, isEmpty);

      expect(provider.addToCart(limitedItem), isTrue);
      expect(provider.addToCart(limitedItem), isTrue);
      expect(provider.addToCart(limitedItem), isFalse);
      expect(provider.cart.first.qty, 2);

      expect(provider.updateQty(0, 3), isFalse);
      expect(provider.cart.first.qty, 2);

      expect(provider.addToCart(serviceItem), isTrue);

      provider.clearCart();
      expect(() => provider.confirmSale(paidAmount: 0), throwsException);
    });
  });

  group('GroceryProvider stock guard', () {
    test('blocks zero-stock products, caps updates, and rejects empty checkout', () async {
      final provider = GroceryProvider();
      const outItem = GroceryProduct(
        id: 'g-0',
        name: 'Zero Sugar',
        nameBn: 'চিনি',
        unit: '1kg',
        unitBn: '১ কেজি',
        price: 120,
        category: 'Pantry',
        imageUrl: '',
        emoji: '🧂',
        stock: 0,
      );
      const limited = GroceryProduct(
        id: 'g-2',
        name: 'Fresh Mango',
        nameBn: 'আম',
        unit: '1kg',
        unitBn: '১ কেজি',
        price: 120,
        category: 'Fruit',
        imageUrl: '',
        emoji: '🥭',
        stock: 2,
      );

      expect(provider.addToCart(outItem), isFalse);
      expect(provider.cart, isEmpty);

      expect(provider.addToCart(limited), isTrue);
      expect(provider.updateQuantity(limited.id, 1), isTrue);
      expect(provider.updateQuantity(limited.id, 1), isFalse);
      expect(provider.setQuantity(limited.id, 5), isFalse);
      expect(provider.cart.first.quantity, 2);

      provider.clearCart();
      await expectLater(
        provider.placeSale(paymentMethod: 'Cash', cashTendered: 0),
        throwsException,
      );
    });
  });

  group('PharmacyProvider stock guard', () {
    test('blocks zero-stock medicines, enforces max stock, and rejects empty checkout', () async {
      final provider = PharmacyProvider();
      const outMed = MedicineModel(
        id: 'p-0',
        name: 'Zero Med',
        genericName: 'Paracetamol',
        price: 20,
        category: 'OTC',
        imagePath: '',
        stock: 0,
      );
      const limitedMed = MedicineModel(
        id: 'p-3',
        name: 'Napa Extra',
        genericName: 'Paracetamol',
        price: 25,
        category: 'OTC',
        imagePath: '',
        stock: 3,
      );

      expect(provider.addToCart(outMed), isFalse);
      expect(provider.cart, isEmpty);

      expect(provider.addToCart(limitedMed), isTrue);
      expect(provider.updateQuantity(limitedMed.id, 2), isTrue);
      expect(provider.updateQuantity(limitedMed.id, 1), isFalse);
      expect(provider.cart.first.quantity, 3);

      provider.clearCart();
      await expectLater(
        provider.completeCheckout(paymentMethod: 'CASH', tenderedAmount: 0),
        throwsException,
      );
    });
  });

  group('Restaurant POSProvider stock guard', () {
    test('tracks STANDARD item stock via MenuItem.fromApiJson and allows SERVICE items', () async {
      final provider = POSProvider();
      final standardOut = MenuItem.fromApiJson({
        'id': 'rest-0',
        'name': 'Canned Soda',
        'sellingPrice': 50,
        'productType': 'Standard',
        'totalStock': 0,
      }, 1);
      final standardLimited = MenuItem.fromApiJson({
        'id': 'rest-2',
        'name': 'Bottled Water',
        'sellingPrice': 20,
        'productType': 'STANDARD',
        'totalStock': 2,
      }, 2);
      final kitchenService = MenuItem.fromApiJson({
        'id': 'rest-svc',
        'name': 'Chicken Burger',
        'sellingPrice': 250,
        'productType': 'SERVICE',
        'totalStock': 0,
      }, 3);

      expect(standardOut.trackInventory, isTrue);
      expect(standardOut.stock, 0);
      expect(kitchenService.trackInventory, isFalse);

      expect(provider.addToCart(standardOut), isFalse);
      expect(provider.addToCart(kitchenService), isTrue);

      expect(provider.addToCart(standardLimited, note: 'Cold'), isTrue);
      expect(provider.addToCart(standardLimited, note: 'Room Temp'), isTrue);
      expect(provider.addToCart(standardLimited, note: 'Extra'), isFalse);
      expect(provider.incrementById(standardLimited.id), isFalse);

      provider.clearCart();
      await expectLater(
        provider.placeOrder(paymentMethod: 'Cash'),
        throwsException,
      );
    });
  });

  group('WholesalerProvider stock guard', () {
    test('blocks zero-stock B2B products and never allows qty to exceed stock on setQty', () {
      final provider = WholesalerProvider();
      const outProd = WProduct(
        id: 'w-0',
        name: 'Empty Carton',
        sku: 'W-0',
        warehouseId: 'wh-1',
        category: 'General',
        price: 500,
        b2bPrice: 450,
        bulkPrice: 400,
        bulkMinQty: 10,
        stock: 0,
        stockStatus: WStockStatus.outOfStock,
        emoji: '📦',
        imageUrl: '',
      );
      const limitedProd = WProduct(
        id: 'w-4',
        name: 'Limited Carton',
        sku: 'W-4',
        warehouseId: 'wh-1',
        category: 'General',
        price: 500,
        b2bPrice: 450,
        bulkPrice: 400,
        bulkMinQty: 10,
        stock: 4,
        stockStatus: WStockStatus.lowStock,
        emoji: '📦',
        imageUrl: '',
      );

      expect(provider.addProduct(outProd), isFalse);
      expect(provider.items, isEmpty);

      expect(provider.addProduct(limitedProd), isTrue);
      provider.setQty(limitedProd.id, 10);
      expect(provider.items.first.qty, 4);
      expect(provider.incrementQty(limitedProd.id), isFalse);
    });
  });
}
