import 'package:flutter/foundation.dart';
import '../../../core/models/auth_user.dart';
import '../../../core/services/api_service.dart';
import '../../../core/widgets/smart_scanner_dialog.dart';

enum WCustomerTier { regular, silver, gold, platinum }

class WCustomer {
  final String id;
  final String name;
  final String phone;
  final String customerId;
  final WCustomerTier tier;
  final double creditLimit;
  final double availableCredit;
  final double outstanding;

  const WCustomer({
    required this.id,
    required this.name,
    required this.phone,
    required this.customerId,
    required this.tier,
    required this.creditLimit,
    required this.availableCredit,
    required this.outstanding,
  });

  String get tierName {
    switch (tier) {
      case WCustomerTier.platinum:
        return 'Platinum';
      case WCustomerTier.gold:
        return 'Gold';
      case WCustomerTier.silver:
        return 'Silver';
      case WCustomerTier.regular:
        return 'Standard';
    }
  }

  String get tierLabel => '$tierName Customer';
}

enum WStockStatus { inStock, lowStock, outOfStock }

class WProduct {
  final String id;
  final String name;
  final String sku;
  final String barcode;
  final String warehouseId;
  final String category;
  final double price;
  final double b2bPrice;
  final double bulkPrice;     // price for bulk qty
  final int bulkMinQty;       // min qty for bulk price
  final int stock;
  final WStockStatus stockStatus;
  final String emoji;
  final String imageUrl;

  const WProduct({
    required this.id,
    required this.name,
    required this.sku,
    this.barcode = '',
    required this.warehouseId,
    required this.category,
    required this.price,
    required this.b2bPrice,
    required this.bulkPrice,
    required this.bulkMinQty,
    required this.stock,
    required this.stockStatus,
    required this.emoji,
    required this.imageUrl,
  });
}

class WOrderItem {
  final WProduct product;
  int qty;
  double unitPrice;

  WOrderItem({required this.product, this.qty = 1, double? unitPrice})
      : unitPrice = unitPrice ?? product.b2bPrice;

  double get lineTotal => qty * unitPrice;

  double effectivePrice([bool? isBulk]) {
    return unitPrice;
  }
}

class WHeldOrder {
  final String id;
  final String note;
  final List<WOrderItem> items;
  final DateTime heldAt;

  WHeldOrder({
    required this.id,
    required this.note,
    required this.items,
    required this.heldAt,
  });
}

class WholesalerProvider extends ChangeNotifier {
  static const WCustomer _walkInCustomer = WCustomer(
    id: 'c0',
    name: 'Walk-in Customer',
    phone: '-',
    customerId: 'CUST-WALK',
    tier: WCustomerTier.regular,
    creditLimit: 0,
    availableCredit: 0,
    outstanding: 0,
  );

  // ── Customers ─────────────────────────────────────────────────
  final List<WCustomer> _customers = [_walkInCustomer];

  late WCustomer _selectedCustomer = _customers.first;

  List<WCustomer> get customers => _customers;
  WCustomer get customer => _selectedCustomer;

  void selectCustomer(WCustomer c) {
    _selectedCustomer = c;
    _lastLocalEdit = DateTime.now();
    notifyListeners();
    _pushCartToBackend();
  }

  bool _isLoadingCustomers = false;
  bool get isLoadingCustomers => _isLoadingCustomers;

  Future<void> loadCustomers({String businessType = 'wholesaler', String search = ''}) async {
    _isLoadingCustomers = true;
    notifyListeners();
    try {
      final list = await ApiService.instance.fetchCustomers(businessType: businessType, search: search);
      final List<WCustomer> loaded = [];
      for (var c in list) {
        final id = c['id']?.toString() ?? '';
        final name = c['name']?.toString() ?? 'Customer';
        final phone = c['phone']?.toString() ?? 'N/A';
        final limit = (c['creditLimit'] as num?)?.toDouble() ?? 0.0;
        final due = (c['currentDue'] as num?)?.toDouble() ?? 0.0;
        final avail = (limit - due).clamp(0.0, double.infinity);

        WCustomerTier tier = WCustomerTier.regular;
        final seg = c['segmentation']?.toString().toUpperCase() ?? '';
        if (seg.contains('PLATINUM') || limit >= 100000) {
          tier = WCustomerTier.platinum;
        } else if (seg.contains('GOLD') || limit >= 50000) {
          tier = WCustomerTier.gold;
        } else if (seg.contains('SILVER') || limit >= 20000) {
          tier = WCustomerTier.silver;
        }

        loaded.add(WCustomer(
          id: id,
          name: name,
          phone: phone,
          customerId: 'CUST-${id.length > 5 ? id.substring(0, 5) : id}',
          tier: tier,
          creditLimit: limit,
          availableCredit: avail,
          outstanding: due,
        ));
      }

      _customers
        ..clear()
        ..addAll(loaded)
        ..add(_walkInCustomer);

      final found = _customers.where((x) => x.id == _selectedCustomer.id);
      if (found.isNotEmpty) {
        _selectedCustomer = found.first;
      } else {
        _selectedCustomer = _customers.first;
      }
    } catch (e) {
      debugPrint('Error loading customers in provider: $e');
    } finally {
      _isLoadingCustomers = false;
      notifyListeners();
    }
  }

  Future<WCustomer?> addCustomer({
    required String name,
    required String phone,
    String? email,
    String? address,
    String businessType = 'wholesaler',
  }) async {
    final payload = {
      'name': name.trim(),
      'phone': phone.trim(),
      if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
      if (address != null && address.trim().isNotEmpty) 'address': address.trim(),
      'segmentation': 'WHOLESALE',
    };
    final res = await ApiService.instance.createCustomer(
      businessType: businessType,
      payload: payload,
    );

    if (res == null || res['id'] == null) {
      throw Exception('Server did not return customer ID');
    }

    final newId = res['id'].toString();
    final newCust = WCustomer(
      id: newId,
      name: (res['name'] ?? name).toString().trim(),
      phone: (res['phone'] ?? phone).toString().trim(),
      customerId: 'CUST-${newId.length > 5 ? newId.substring(0, 5) : newId}',
      tier: WCustomerTier.regular,
      creditLimit: 0,
      availableCredit: 0,
      outstanding: 0,
    );

    _customers.insert(0, newCust);
    _selectedCustomer = newCust;
    _lastLocalEdit = DateTime.now();
    notifyListeners();
    _pushCartToBackend();

    // Re-fetch all customers from server so memory and DB are 100% synchronized
    loadCustomers(businessType: businessType);

    return newCust;
  }

  // ── Warehouse ──────────────────────────────────────────────────
  String _selectedWarehouse = 'All Warehouses';
  String get selectedWarehouse => _selectedWarehouse;
  void setWarehouse(String w) {
    _selectedWarehouse = w;
    notifyListeners();
  }

  // ── Products ───────────────────────────────────────────────────
  String _selectedCategory = 'All Products';
  final List<String> _apiCategories = [];
  String _searchQuery = '';
  bool _showLowStockOnly = false;
  bool _gridView = true;

  String get selectedCategory => _selectedCategory;
  List<String> get categories {
    final set = <String>{'All Products', ..._apiCategories};
    for (final p in _allProducts) {
      final cat = p.category.trim();
      if (cat.isNotEmpty && cat != 'All Products' && cat != 'All') {
        set.add(cat);
      }
    }
    return set.toList();
  }
  String get searchQuery => _searchQuery;
  bool get showLowStockOnly => _showLowStockOnly;
  bool get isGridView => _gridView;

  void setCategory(String cat) {
    _selectedCategory = cat;
    notifyListeners();
  }

  void setSearchQuery(String q) {
    _searchQuery = q;
    notifyListeners();
  }

  void toggleLowStock() {
    _showLowStockOnly = !_showLowStockOnly;
    notifyListeners();
  }

  void toggleView() {
    _gridView = !_gridView;
    notifyListeners();
  }

  String? _activeSessionKey;
  bool _hasLoadedFromApi = false;
  bool get hasLoadedFromApi => _hasLoadedFromApi;

  WholesalerProvider();

  void syncSession(AuthUser? user, {String? activeBusiness}) {
    if (user == null || !user.hasMobileAccess) {
      if (_activeSessionKey != null) {
        resetSession(notify: false);
      }
      return;
    }
    final key = '${user.tenantId}:${user.id}';
    if (_activeSessionKey != key) {
      resetSession(notify: false);
      _activeSessionKey = key;
      if (activeBusiness == 'wholesaler' ||
          activeBusiness == 'wholesale' ||
          user.businessTypes.contains('wholesaler') ||
          user.businessTypes.contains('wholesale')) {
        Future.microtask(() async {
          await loadProducts(businessType: 'wholesaler');
          await syncActiveCartWithBackend(businessType: 'wholesaler');
          await loadCustomers(businessType: 'wholesaler');
        });
      }
    }
  }

  void resetSession({bool notify = true}) {
    _activeSessionKey = null;
    _hasLoadedFromApi = false;
    _allProducts.clear();
    _apiCategories.clear();
    _items.clear();
    _heldOrders.clear();
    _customers
      ..clear()
      ..add(_walkInCustomer);
    _selectedCustomer = _walkInCustomer;
    _searchQuery = '';
    _selectedCategory = 'All Products';
    _discountFlat = 0.0;
    _shippingCost = 0.0;
    _note = '';
    _todaysSales = 0.0;
    _ordersCount = 0;
    _collectedCash = 0.0;
    if (notify) notifyListeners();
  }

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  Future<void> loadProducts({String businessType = 'wholesaler'}) async {
    if (!ApiService.instance.isAuthenticated) return;
    _isLoading = true;
    notifyListeners();
    try {
      final results = await Future.wait([
        ApiService.instance.fetchDefaultTaxRate(businessType: businessType),
        ApiService.instance.fetchProductsResult(businessType: businessType),
        ApiService.instance.fetchCategories(businessType: businessType),
        ApiService.instance.fetchSalesOrders(businessType: businessType, limit: 50),
      ]);
      _taxRate = results[0] as double;
      final prodRes = results[1] as ({bool ok, List<Map<String, dynamic>> items});
      final apiCats = results[2] as List<Map<String, dynamic>>;
      final recentOrders = results[3] as List<dynamic>;

      _apiCategories.clear();
      for (final c in apiCats) {
        final name = c['name']?.toString().trim() ?? '';
        if (name.isNotEmpty && !_apiCategories.contains(name)) {
          _apiCategories.add(name);
        }
      }

      if (prodRes.ok) {
        _hasLoadedFromApi = true;
        final List<WProduct> loaded = [];
        for (int i = 0; i < prodRes.items.length; i++) {
          loaded.add(_wProductFromApi(prodRes.items[i], i));
        }
        _allProducts.clear();
        _allProducts.addAll(loaded);
      }

      double totalRev = 0.0;
      double totalPaid = 0.0;
      for (final o in recentOrders) {
        totalRev += (o.totalAmount as num?)?.toDouble() ?? 0.0;
        totalPaid += (o.paidAmount as num?)?.toDouble() ?? 0.0;
      }
      _ordersCount = recentOrders.length;
      _todaysSales = totalRev;
      _collectedCash = totalPaid;
    } catch (e) {
      debugPrint('Error loading wholesale products: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  WProduct _wProductFromApi(Map<String, dynamic> p, int fallbackIndex) {
    final sellingPrice =
        (p['sellingPrice'] as num?)?.toDouble() ??
        (p['price'] as num?)?.toDouble() ??
        (double.tryParse(p['sellingPrice']?.toString() ?? '') ?? 0.0);
    final rawStock =
        (p['totalStock'] as num?)?.toDouble() ??
        (p['stock'] as num?)?.toDouble() ??
        (p['stockQty'] as num?)?.toDouble() ??
        (p['stock_qty'] as num?)?.toDouble() ??
        0.0;
    final stock = rawStock <= 0 ? 0 : rawStock.toInt();
    final stockStatus = rawStock <= 0
        ? WStockStatus.outOfStock
        : (stock <= 10 ? WStockStatus.lowStock : WStockStatus.inStock);
    final rawBarcode = (p['barcode'] ?? p['ean'] ?? p['upc'] ?? '')
        .toString()
        .trim();
    final rawSku = (p['sku'] ?? 'SKU-$fallbackIndex').toString().trim();

    return WProduct(
      id: p['id']?.toString() ?? 'wp-$fallbackIndex',
      name: p['name']?.toString() ?? 'Product $fallbackIndex',
      sku: rawSku,
      barcode: rawBarcode,
      warehouseId: 'WH-01',
      category: p['category'] is Map
          ? (p['category']['name'] ?? 'General').toString()
          : (p['category']?.toString() ?? 'General'),
      price: sellingPrice,
      b2bPrice: sellingPrice,
      bulkPrice: sellingPrice,
      bulkMinQty: 10,
      stock: stock,
      stockStatus: stockStatus,
      emoji: '📦',
      imageUrl:
          p['imageUrl']?.toString() ??
          'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=200',
    );
  }

  final List<WProduct> _allProducts = [];

  List<WProduct> get allProducts => _allProducts;

  List<WProduct> get filteredProducts {
    final q = _searchQuery.toLowerCase();
    var list = _allProducts.where((p) {
      final matchCat =
          _selectedCategory == 'All Products' ||
          _selectedCategory == 'All' ||
          p.category.trim().toLowerCase() == _selectedCategory.trim().toLowerCase();
      final matchSearch =
          q.isEmpty ||
          p.name.toLowerCase().contains(q) ||
          p.sku.toLowerCase().contains(q) ||
          p.barcode.toLowerCase().contains(q) ||
          p.id.toLowerCase().contains(q);
      final matchLow =
          !_showLowStockOnly || p.stockStatus == WStockStatus.lowStock;
      return matchCat && matchSearch && matchLow;
    }).toList();
    return list;
  }

  /// Processes any scanned barcode/QR string (product barcode, SKU, ID,
  /// JSON/URL QR, or discount QR) against local catalog + live wholesale API.
  Future<SmartScanOutcome> processScannedCode(String rawInput) async {
    final parsed = ParsedScanPayload.parse(rawInput);
    if (parsed.raw.isEmpty) {
      return const SmartScanOutcome(
        isSuccess: false,
        rawCode: '',
        messageEn: 'Empty code scanned',
        messageBn: 'খালি কোড স্ক্যান হয়েছে',
      );
    }

    if (parsed.discountPercent != null && parsed.discountPercent! > 0) {
      final pct = parsed.discountPercent!.clamp(0.0, 100.0);
      final discVal = subtotal > 0 ? (subtotal * pct / 100.0) : pct;
      setDiscount(discVal);
      final pctText = pct.toStringAsFixed(pct % 1 == 0 ? 0 : 1);
      return SmartScanOutcome(
        isSuccess: true,
        rawCode: parsed.raw,
        messageEn: 'Applied $pctText% wholesale discount',
        messageBn: '$pctText% ডিসকাউন্ট প্রয়োগ হয়েছে',
      );
    }

    final lookupCode = parsed.lookupCode;
    final norm = lookupCode.toLowerCase();
    WProduct? matched;
    for (final p in _allProducts) {
      if ((p.barcode.isNotEmpty && p.barcode.toLowerCase() == norm) ||
          (p.sku.isNotEmpty && p.sku.toLowerCase() == norm) ||
          p.id.toLowerCase() == norm ||
          p.name.toLowerCase() == norm) {
        matched = p;
        break;
      }
    }

    if (matched == null && lookupCode.isNotEmpty) {
      final apiProduct = await ApiService.instance.lookupProductByCode(
        code: lookupCode,
        businessType: 'wholesaler',
      );
      if (apiProduct != null) {
        final parsedProd = _wProductFromApi(apiProduct, _allProducts.length);
        final idx = _allProducts.indexWhere((p) => p.id == parsedProd.id);
        if (idx >= 0) {
          matched = _allProducts[idx];
        } else {
          _allProducts.insert(0, parsedProd);
          matched = parsedProd;
        }
      }
    }

    if (matched != null) {
      final added = addProduct(matched);
      if (!added) {
        return SmartScanOutcome(
          isSuccess: false,
          rawCode: parsed.raw,
          messageEn: matched.stock <= 0
              ? '"${matched.name}" is out of stock'
              : 'Max available stock (${matched.stock}) reached for "${matched.name}"',
          messageBn: matched.stock <= 0
              ? '"${matched.name}" স্টকে নেই'
              : '"${matched.name}"-এর সর্বোচ্চ স্টক (${matched.stock}) পূর্ণ হয়েছে',
        );
      }
      final priceStr = matched.price.toStringAsFixed(2);
      return SmartScanOutcome(
        isSuccess: true,
        rawCode: parsed.raw,
        messageEn: 'Added "${matched.name}" (৳$priceStr)',
        messageBn: 'কার্টে যোগ হয়েছে: ${matched.name} (৳$priceStr)',
      );
    }

    return SmartScanOutcome(
      isSuccess: false,
      rawCode: lookupCode,
      messageEn: 'No wholesale item matched "$lookupCode"',
      messageBn: '"$lookupCode" কোডের কোনো হোলসেল পণ্য পাওয়া যায়নি',
    );
  }

  // ── Order Items ───────────────────────────────────────────────
  final List<WOrderItem> _items = [];
  List<WOrderItem> get items => _items;

  bool _isBulkPricing = false;
  bool get isBulkPricing => _isBulkPricing;
  void toggleBulkPricing() {
    _isBulkPricing = !_isBulkPricing;
    for (var item in _items) {
      item.unitPrice = item.effectivePrice(_isBulkPricing);
    }
    notifyListeners();
    _pushCartToBackend();
  }

  bool _isSyncingCart = false;
  DateTime _lastLocalEdit = DateTime.fromMillisecondsSinceEpoch(0);

  Future<void> syncActiveCartWithBackend({
    String businessType = 'wholesaler',
    bool isPolling = false,
  }) async {
    if (_isSyncingCart) return;
    // When polling in background, don't overwrite if user locally edited within last 6 seconds
    if (isPolling && DateTime.now().difference(_lastLocalEdit).inSeconds < 6) {
      return;
    }
    _isSyncingCart = true;
    try {
      final res = await ApiService.instance.fetchActiveCart(
        businessType: businessType,
        channel: 'wholesale',
      );
      if (res != null) {
        final rawItems = res['items'];
        if (rawItems is List) {
          final List<WOrderItem> restored = [];
          for (var item in rawItems) {
            if (item is Map) {
              final pid = item['productId']?.toString() ?? item['id']?.toString() ?? '';
              final name = item['name']?.toString() ?? 'Item';
              final sku = item['sku']?.toString() ?? '';
              final qty = (item['qty'] as num?)?.toInt() ?? 1;
              final unitPrice = (item['unitPrice'] as num?)?.toDouble() ??
                  (item['price'] as num?)?.toDouble() ??
                  0.0;
              final imageUrl = item['imageUrl']?.toString() ?? '';

              WProduct? match;
              for (var p in _allProducts) {
                if (p.id == pid || (sku.isNotEmpty && p.sku == sku) || p.name.toLowerCase() == name.toLowerCase()) {
                  match = p;
                  break;
                }
              }
              match ??= WProduct(
                id: pid.isNotEmpty ? pid : 'wp-sync-${DateTime.now().millisecondsSinceEpoch}',
                name: name,
                sku: sku,
                warehouseId: 'WH-01',
                category: 'General',
                price: unitPrice,
                b2bPrice: unitPrice,
                bulkPrice: unitPrice * 0.95,
                bulkMinQty: 10,
                stock: 999,
                stockStatus: WStockStatus.inStock,
                emoji: '📦',
                imageUrl: imageUrl.isNotEmpty
                    ? imageUrl
                    : 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=200',
              );

              restored.add(WOrderItem(
                product: match,
                qty: qty,
                unitPrice: unitPrice,
              ));
            }
          }
          // Always apply – even empty list (e.g. deleted from web POS)
          _items.clear();
          _items.addAll(restored);
        }

        if (res['customerId'] != null && res['customerId'].toString().isNotEmpty) {
          final custId = res['customerId'].toString();
          for (var c in _customers) {
            if (c.id == custId || c.customerId == custId) {
              _selectedCustomer = c;
              break;
            }
          }
        }
        if (res['discountInput'] != null) {
          _discountFlat = double.tryParse(res['discountInput'].toString()) ?? _discountFlat;
        }
        if (res['shipping'] != null) {
          _shippingCost = (res['shipping'] as num?)?.toDouble() ?? _shippingCost;
        }
        if (res['note'] != null && res['note'].toString().isNotEmpty) {
          _note = res['note'].toString();
        }
        notifyListeners();
      }
    } catch (e) {
      debugPrint('Error syncing active cart with backend: $e');
    } finally {
      _isSyncingCart = false;
    }
  }

  void _pushCartToBackend({String businessType = 'wholesaler'}) {
    _lastLocalEdit = DateTime.now();
    final payloadItems = _items.map((i) => {
      'productId': i.product.id,
      'name': i.product.name,
      'sku': i.product.sku,
      'qty': i.qty,
      'unitPrice': i.unitPrice,
      'lineTotal': i.lineTotal,
      'imageUrl': i.product.imageUrl,
    }).toList();

    ApiService.instance.saveActiveCart(
      businessType: businessType,
      payload: {
        'channel': 'wholesale',
        'items': payloadItems,
        'customerId': _selectedCustomer.id,
        'discountInput': _discountFlat.toString(),
        'discountMode': 'flat',
        'shipping': _shippingCost,
        'note': _note,
      },
    );
  }

  bool addProduct(WProduct p) {
    if (p.stock <= 0 || p.stockStatus == WStockStatus.outOfStock) {
      return false; // Out of stock!
    }
    final existingIndex = _items.indexWhere((i) => i.product.id == p.id);
    if (existingIndex != -1) {
      if (_items[existingIndex].qty >= p.stock) {
        return false; // Stock limit reached!
      }
      _items[existingIndex].qty++;
      _items[existingIndex].unitPrice = p.price;
    } else {
      _items.add(WOrderItem(
        product: p,
        unitPrice: p.price,
      ));
    }
    notifyListeners();
    _pushCartToBackend();
    return true;
  }

  bool incrementQty(String productId) {
    final index = _items.indexWhere((i) => i.product.id == productId);
    if (index != -1) {
      final item = _items[index];
      if (item.product.stock <= 0 || item.qty >= item.product.stock) {
        return false; // Out of stock or stock limit reached
      }
      item.qty++;
      item.unitPrice = item.product.price;
      notifyListeners();
      _pushCartToBackend();
      return true;
    }
    return false;
  }

  void decrementQty(String productId) {
    final item = _items.firstWhere((i) => i.product.id == productId);
    if (item.qty > 1) {
      item.qty--;
      item.unitPrice = item.product.price;
    } else {
      _items.removeWhere((i) => i.product.id == productId);
    }
    notifyListeners();
    _pushCartToBackend();
  }

  void setQty(String productId, int newQty) {
    final index = _items.indexWhere((i) => i.product.id == productId);
    if (index != -1) {
      final maxStock = _items[index].product.stock;
      if (newQty <= 0 || maxStock <= 0) {
        _items.removeAt(index);
      } else {
        final finalQty = newQty > maxStock ? maxStock : newQty;
        _items[index].qty = finalQty;
        _items[index].unitPrice = _items[index].product.price;
      }
      notifyListeners();
      _pushCartToBackend();
    }
  }

  void removeItem(String productId) {
    _items.removeWhere((i) => i.product.id == productId);
    notifyListeners();
    _pushCartToBackend();
  }

  void clearOrder() {
    _items.clear();
    _discountFlat = 0.0;
    _shippingCost = 0.0;
    notifyListeners();
    _pushCartToBackend();
  }

  // ── Pricing ───────────────────────────────────────────────────
  double get subtotal => _items.fold(0, (s, i) => s + i.lineTotal);
  double _discountFlat = 0.0;
  double get discountFlat => _discountFlat;
  void setDiscount(double d) {
    _discountFlat = d;
    notifyListeners();
    _pushCartToBackend();
  }

  double _taxRate = 0.15; // 15% VAT Mushak-6.3
  double get taxRate => _taxRate;
  double get taxAmount => (subtotal - _discountFlat).clamp(0, double.infinity) * _taxRate;

  double _shippingCost = 0.0;
  double get shippingCost => _shippingCost;
  void setShipping(double s) {
    _shippingCost = s;
    notifyListeners();
    _pushCartToBackend();
  }

  double get grandTotal => (subtotal - _discountFlat).clamp(0, double.infinity) + taxAmount + _shippingCost;


  int get totalItems => _items.fold(0, (s, i) => s + i.qty);

  // ── Stats ─────────────────────────────────────────────────────
  double _todaysSales = 0.0;
  int _ordersCount = 0;
  double _collectedCash = 0.0;

  double get todaysSales => _todaysSales;
  int get ordersCount => _ordersCount;
  int get deliveryCount => _ordersCount;
  int get customersCount => _customers.where((c) => c.id != 'c0').length;
  int get pendingOrdersCount => _heldOrders.length;
  int get lowStockAlerts =>
      _allProducts.where((p) => p.stock > 0 && p.stock <= 10).length;
  double get totalReceivables =>
      _customers.fold(0.0, (s, c) => s + c.outstanding);
  double get collectedCash => _collectedCash;
  int get returnsCount => 0;
  int get activeWarehouses => 1;

  // ── Hold Order ────────────────────────────────────────────────
  final List<WHeldOrder> _heldOrders = [];
  List<WHeldOrder> get heldOrders => _heldOrders;

  String get orderNo {
    return 'INV-${DateTime.now().millisecondsSinceEpoch.toRadixString(16).toUpperCase()}';
  }

  bool holdCurrentOrder(String note) {
    if (_items.isEmpty) return false;
    _heldOrders.add(WHeldOrder(
      id: orderNo,
      note: note,
      items: List.from(_items),
      heldAt: DateTime.now(),
    ));
    _items.clear();
    _discountFlat = 0.0;
    _shippingCost = 0.0;
    notifyListeners();
    return true;
  }

  void recallOrder(WHeldOrder order) {
    _items.clear();
    _items.addAll(order.items);
    _heldOrders.removeWhere((o) => o.id == order.id);
    notifyListeners();
  }

  // ── Additional Order Info ─────────────────────────────────────
  String _salesRep = 'John Smith';
  String get salesRep => _salesRep;
  void setSalesRep(String s) { _salesRep = s; notifyListeners(); }

  String _deliveryDate = '20 May, 2025 • 10:00 AM';
  String get deliveryDate => _deliveryDate;
  void setDeliveryDate(String d) { _deliveryDate = d; notifyListeners(); }

  String _deliveryMethod = 'Our Delivery';
  String get deliveryMethod => _deliveryMethod;
  void setDeliveryMethod(String d) { _deliveryMethod = d; notifyListeners(); }

  String _paymentTerm = '30 Days';
  String get paymentTerm => _paymentTerm;
  void setPaymentTerm(String p) { _paymentTerm = p; notifyListeners(); }

  double _commission = 2.5;
  double get commission => _commission;
  double get commissionAmount => grandTotal * (_commission / 100);
  void setCommission(double c) { _commission = c; notifyListeners(); }

  String _note = '';
  String get note => _note;
  void setNote(String n) {
    _note = n;
    notifyListeners();
    _pushCartToBackend();
  }

  int _attachmentsCount = 0;
  int get attachmentsCount => _attachmentsCount;
  void setAttachmentsCount(int c) { _attachmentsCount = c; notifyListeners(); }
}
