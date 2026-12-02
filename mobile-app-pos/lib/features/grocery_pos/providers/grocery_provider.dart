import 'dart:async';
import 'package:flutter/foundation.dart';
import '../../../core/models/auth_user.dart';
import '../../../core/services/api_service.dart';
import '../../../core/widgets/smart_scanner_dialog.dart';
import '../models/grocery_product.dart';
import '../models/grocery_cart_item.dart';
import '../models/grocery_sale.dart';

class GroceryProvider extends ChangeNotifier {
  bool _isLoading = false;
  bool get isLoading => _isLoading;

  final List<GroceryProduct> _allProducts = [
    const GroceryProduct(
      id: '1', name: 'Banana', nameBn: 'কলা', unit: '1kg', unitBn: '১ কেজি',
      price: 60.00, category: 'Fruits & Veg', emoji: '🍌',
      imageUrl: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=300',
      colorHint: ColorHint.yellow, stock: 85,
    ),
    GroceryProduct(
      id: '2', name: 'Red Apple', nameBn: 'লাল আপেল', unit: '1kg', unitBn: '১ কেজি',
      price: 180.00, category: 'Fruits & Veg', emoji: '🍎',
      imageUrl: 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=300',
      colorHint: ColorHint.red, stock: 42,
    ),
    GroceryProduct(
      id: '3', name: 'Potato', nameBn: 'আলু', unit: '1kg', unitBn: '১ কেজি',
      price: 35.00, category: 'Fruits & Veg', emoji: '🥔',
      imageUrl: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=300',
      colorHint: ColorHint.brown, stock: 120,
    ),
    GroceryProduct(
      id: '4', name: 'Onion', nameBn: 'পেঁয়াজ', unit: '1kg', unitBn: '১ কেজি',
      price: 55.00, category: 'Fruits & Veg', emoji: '🧅',
      imageUrl: 'https://images.unsplash.com/photo-1518977956812-cd3dbadaaf31?w=300',
      colorHint: ColorHint.purple, stock: 95,
    ),
    GroceryProduct(
      id: '5', name: 'Tomato', nameBn: 'টমেটো', unit: '1kg', unitBn: '১ কেজি',
      price: 45.00, category: 'Fruits & Veg', emoji: '🍅',
      imageUrl: 'https://images.unsplash.com/photo-1546470427-e212b7d31075?w=300',
      colorHint: ColorHint.red, stock: 60,
    ),
    GroceryProduct(
      id: '6', name: 'Cucumber', nameBn: 'শসা', unit: '1kg', unitBn: '১ কেজি',
      price: 40.00, category: 'Fruits & Veg', emoji: '🥒',
      imageUrl: 'https://images.unsplash.com/photo-1449300079323-97d94626e21b?w=300',
      colorHint: ColorHint.green, stock: 38,
    ),
    GroceryProduct(
      id: '7', name: 'Basmati Rice', nameBn: 'বাসমতি চাল', unit: '1kg', unitBn: '১ কেজি',
      price: 120.00, category: 'Grocery', emoji: '🌾',
      imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=300',
      colorHint: ColorHint.yellow, offerPercent: 5, stock: 70,
    ),
    GroceryProduct(
      id: '8', name: 'Sunflower Oil', nameBn: 'সূর্যমুখী তেল', unit: '1L', unitBn: '১ লিটার',
      price: 185.00, category: 'Grocery', emoji: '🫒',
      imageUrl: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=300',
      colorHint: ColorHint.yellow, offerPercent: 2, stock: 55,
    ),
    GroceryProduct(
      id: '9', name: 'Milk', nameBn: 'দুধ', unit: '1L', unitBn: '১ লিটার',
      price: 70.00, category: 'Dairy', emoji: '🥛',
      imageUrl: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=300',
      colorHint: ColorHint.blue, stock: 48,
    ),
    GroceryProduct(
      id: '10', name: 'Eggs (Dozen)', nameBn: 'ডিম (ডজন)', unit: '12 pcs', unitBn: '১২ পিস',
      price: 145.00, category: 'Dairy', emoji: '🥚',
      imageUrl: 'https://images.unsplash.com/photo-1582722877114-3ee5b4a0d0e9?w=300',
      colorHint: ColorHint.yellow, stock: 30,
    ),
    GroceryProduct(
      id: '11', name: 'Sugar', nameBn: 'চিনি', unit: '1kg', unitBn: '১ কেজি',
      price: 110.00, category: 'Grocery', emoji: '🧂',
      imageUrl: 'https://images.unsplash.com/photo-1581441363689-1f3c3c414635?w=300',
      colorHint: ColorHint.teal, stock: 80,
    ),
    GroceryProduct(
      id: '12', name: 'Atta', nameBn: 'আটা', unit: '1kg', unitBn: '১ কেজি',
      price: 55.00, category: 'Grocery', emoji: '🌾',
      imageUrl: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=300',
      colorHint: ColorHint.brown, stock: 65,
    ),
    GroceryProduct(
      id: '13', name: 'Lays Classic', nameBn: 'লেইস ক্লাসিক', unit: '52g', unitBn: '৫২ গ্রাম',
      price: 30.00, category: 'Snacks', emoji: '🥔',
      imageUrl: 'https://images.unsplash.com/photo-1566478989037-ed9699f0c1e4?w=300',
      colorHint: ColorHint.yellow, stock: 90,
    ),
    GroceryProduct(
      id: '14', name: 'Coca-Cola', nameBn: 'কোকা-কোলা', unit: '1.25L', unitBn: '১.২৫ লিটার',
      price: 65.00, category: 'Beverages', emoji: '🥤',
      imageUrl: 'https://images.unsplash.com/photo-1629203851122-3726ecdf080e?w=300',
      colorHint: ColorHint.red, stock: 75,
    ),
    GroceryProduct(
      id: '15', name: 'Nescafe', nameBn: 'নেসক্যাফে', unit: '50g', unitBn: '৫০ গ্রাম',
      price: 220.00, category: 'Beverages', emoji: '☕',
      imageUrl: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=300',
      colorHint: ColorHint.brown, offerPercent: 10, stock: 25,
    ),
    GroceryProduct(
      id: '16', name: 'Surf Excel', nameBn: 'সার্ফ এক্সেল', unit: '1kg', unitBn: '১ কেজি',
      price: 180.00, category: 'Household', emoji: '🧴',
      imageUrl: 'https://images.unsplash.com/photo-1583947215259-38e31be8751f?w=300',
      colorHint: ColorHint.blue, stock: 40,
    ),
    GroceryProduct(
      id: '17', name: 'Toilet Tissue', nameBn: 'টয়লেট টিস্যু', unit: '4 rolls', unitBn: '৪ রোল',
      price: 95.00, category: 'Household', emoji: '🧻',
      imageUrl: 'https://images.unsplash.com/photo-1584556812952-905ffd0c611a?w=300',
      colorHint: ColorHint.teal, stock: 50,
    ),
    GroceryProduct(
      id: '18', name: 'Detergent', nameBn: 'ডিটারজেন্ট', unit: '500g', unitBn: '৫০০ গ্রাম',
      price: 85.00, category: 'Household', emoji: '🫧',
      imageUrl: 'https://images.unsplash.com/photo-1563453392212-326f5e854473?w=300',
      colorHint: ColorHint.blue, stock: 35,
    ),
  ];

  static const GroceryCustomer _walkInCustomer = GroceryCustomer(
    id: 'c0',
    name: 'Walk-in Customer',
    nameBn: 'ওয়াক-ইন কাস্টমার',
    phone: '—',
    loyaltyPoints: 0,
  );

  final List<GroceryCustomer> _customers = [_walkInCustomer];
  final List<String> _apiCategories = [];

  String _searchQuery = '';
  String _selectedCategory = 'All Items';
  String _selectedPayment = 'Cash';
  String _numpadValue = '';
  String _couponCode = '';
  String _salesNote = '';
  String? _appliedCoupon;
  double _billDiscountPercent = 0.0;
  String _invoiceNo = 'INV-250520-0012';
  int _invoiceSeq = 12;
  GroceryCustomer _customer = _walkInCustomer;

  late final List<GroceryCartItem> _cart;
  final List<HeldBill> _heldBills = [];
  final List<CompletedSale> _completedSales = [];
  final List<GroceryProduct> _recentProducts = [];

  String? _activeSessionKey;
  bool _hasLoadedFromApi = false;
  bool get hasLoadedFromApi => _hasLoadedFromApi;

  GroceryProvider() {
    _cart = [];
    _customer = _walkInCustomer;
  }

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
      if (activeBusiness == 'grocery' ||
          user.businessTypes.contains('grocery')) {
        Future.microtask(() => loadProducts(businessType: 'grocery'));
      }
    }
  }

  void resetSession({bool notify = true}) {
    _activeSessionKey = null;
    _hasLoadedFromApi = false;
    _allProducts.clear();
    _apiCategories.clear();
    _customers
      ..clear()
      ..add(_walkInCustomer);
    _customer = _walkInCustomer;
    _cart.clear();
    _heldBills.clear();
    _completedSales.clear();
    _recentProducts.clear();
    _searchQuery = '';
    _selectedCategory = 'All Items';
    _billDiscountPercent = 0.0;
    _appliedCoupon = null;
    _salesNote = '';
    if (notify) notifyListeners();
  }

  Future<void> loadProducts({String businessType = 'grocery'}) async {
    if (!ApiService.instance.isAuthenticated) return;
    _isLoading = true;
    notifyListeners();
    try {
      final results = await Future.wait([
        ApiService.instance.fetchDefaultTaxRate(businessType: businessType),
        ApiService.instance.fetchProductsResult(businessType: businessType),
        ApiService.instance.fetchCategories(businessType: businessType),
        ApiService.instance.fetchCustomers(businessType: businessType),
      ]);
      _taxRate = results[0] as double;
      final prodRes = results[1] as ({bool ok, List<Map<String, dynamic>> items});
      final apiCats = results[2] as List<Map<String, dynamic>>;
      final apiCusts = results[3] as List<Map<String, dynamic>>;

      _apiCategories.clear();
      for (final c in apiCats) {
        final name = c['name']?.toString().trim() ?? '';
        if (name.isNotEmpty && !_apiCategories.contains(name)) {
          _apiCategories.add(name);
        }
      }

      if (prodRes.ok) {
        _hasLoadedFromApi = true;
        final List<GroceryProduct> loaded = [];
        for (int i = 0; i < prodRes.items.length; i++) {
          loaded.add(_groceryProductFromApi(prodRes.items[i], i));
        }
        _allProducts.clear();
        _allProducts.addAll(loaded);
      }

      _customers
        ..clear()
        ..add(_walkInCustomer);
      for (final c in apiCusts) {
        final id = c['id']?.toString() ?? '';
        final name = c['name']?.toString() ?? 'Customer';
        final phone = c['phone']?.toString() ?? '—';
        final pts = (c['loyaltyPoints'] as num?)?.toInt() ?? 0;
        if (id.isNotEmpty) {
          _customers.add(GroceryCustomer(
            id: id,
            name: name,
            nameBn: name,
            phone: phone.isEmpty ? '—' : phone,
            loyaltyPoints: pts,
          ));
        }
      }
      if (_customer.id != 'c0') {
        final match = _customers.where((c) => c.id == _customer.id).toList();
        if (match.isNotEmpty) _customer = match.first;
      }
    } catch (e) {
      debugPrint('Error loading grocery products: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  List<GroceryProduct> get allProducts => List.unmodifiable(_allProducts);

  List<GroceryProduct> get filteredProducts {
    var list = _allProducts.toList();
    if (_selectedCategory != 'All Items' && _selectedCategory != 'All') {
      final sel = _selectedCategory.trim().toLowerCase();
      list = list.where((p) => p.category.trim().toLowerCase() == sel).toList();
    }
    if (_searchQuery.isNotEmpty) {
      final q = _searchQuery.toLowerCase();
      list = list.where((p) =>
          p.name.toLowerCase().contains(q) ||
          p.nameBn.contains(q) ||
          p.unit.toLowerCase().contains(q) ||
          p.barcode.toLowerCase().contains(q) ||
          p.sku.toLowerCase().contains(q) ||
          p.id.toLowerCase().contains(q)).toList();
    }
    return list;
  }

  List<GroceryProduct> get offerProducts =>
      _allProducts.where((p) => (p.offerPercent ?? 0) > 0).toList();

  List<GroceryProduct> get lowStockProducts =>
      _allProducts.where((p) => p.stock < 40).toList();

  List<GroceryProduct> get recentProducts =>
      _recentProducts.isEmpty ? _allProducts.take(6).toList() : List.unmodifiable(_recentProducts);

  String get searchQuery => _searchQuery;
  String get selectedCategory => _selectedCategory;
  String get selectedPayment => _selectedPayment;
  String get numpadValue => _numpadValue;
  String get couponCode => _couponCode;
  String? get appliedCoupon => _appliedCoupon;
  String get salesNote => _salesNote;
  double get billDiscountPercent => _billDiscountPercent;
  String get invoiceNo => _invoiceNo;
  int get loyaltyPoints => _customer.loyaltyPoints;
  String get customerName => _customer.name;
  GroceryCustomer get customer => _customer;
  List<GroceryCustomer> get customerList => List.unmodifiable(_customers);
  List<String> get categories {
    final set = <String>{'All Items', ..._apiCategories};
    for (final p in _allProducts) {
      if (p.category.isNotEmpty && p.category != 'All Items') {
        set.add(p.category);
      }
    }
    return set.toList();
  }
  List<GroceryCartItem> get cart => _cart;
  List<HeldBill> get heldBills => List.unmodifiable(_heldBills);
  List<CompletedSale> get completedSales => List.unmodifiable(_completedSales);

  int get totalItems => _cart.length;
  int get totalQty => _cart.fold(0, (s, i) => s + i.quantity);

  double _taxRate = 0.15; // 15% System Standard VAT
  double get taxRate => _taxRate;
  int get taxRatePct => (_taxRate * 100).round();

  double get itemsSubtotal => _cart.fold(0.0, (s, i) => s + i.lineSubtotal);
  double get itemsDiscount => _cart.fold(0.0, (s, i) => s + i.lineDiscount);
  double get billDiscount =>
      (itemsSubtotal - itemsDiscount) * (_billDiscountPercent / 100);
  double get totalDiscount => itemsDiscount + billDiscount;
  double get subtotal => itemsSubtotal;
  double get taxableAmount => (itemsSubtotal - totalDiscount).clamp(0.0, double.infinity);
  double get vat => taxableAmount * _taxRate;
  double get grandTotal => taxableAmount + vat;
  double get totalSavings => totalDiscount;

  void setSearchQuery(String q) {
    _searchQuery = q;
    notifyListeners();
  }

  void setCategory(String c) {
    _selectedCategory = c;
    notifyListeners();
  }

  void setPayment(String p) {
    _selectedPayment = p;
    notifyListeners();
  }

  void setCouponCode(String c) {
    _couponCode = c;
    notifyListeners();
  }

  void setSalesNote(String n) {
    _salesNote = n;
    notifyListeners();
  }

  void setCustomer(GroceryCustomer c) {
    _customer = c;
    notifyListeners();
  }

  Future<GroceryCustomer?> addCustomer({
    required String name,
    required String phone,
  }) async {
    final res = await ApiService.instance.createCustomer(
      payload: {'name': name, 'phone': phone},
      businessType: 'grocery',
    );
    if (res == null) return null;
    final created = GroceryCustomer(
      id: res['id']?.toString() ?? DateTime.now().millisecondsSinceEpoch.toString(),
      name: res['name']?.toString() ?? name,
      nameBn: res['name']?.toString() ?? name,
      phone: res['phone']?.toString() ?? phone,
      loyaltyPoints: (res['loyaltyPoints'] as num?)?.toInt() ?? 0,
    );
    _customers.insert(1, created);
    _customer = created;
    notifyListeners();
    return created;
  }

  void applyBillDiscount(double percent) {
    _billDiscountPercent = percent.clamp(0, 100);
    notifyListeners();
  }

  bool applyCouponCode(String code) {
    final c = code.trim().toUpperCase();
    if (c == 'SAVE10') {
      _couponCode = c;
      _appliedCoupon = c;
      _billDiscountPercent = 10;
      notifyListeners();
      return true;
    }
    if (c == 'FRESH5') {
      _couponCode = c;
      _appliedCoupon = c;
      _billDiscountPercent = 5;
      notifyListeners();
      return true;
    }
    if (c == 'WELCOME20') {
      _couponCode = c;
      _appliedCoupon = c;
      _billDiscountPercent = 20;
      notifyListeners();
      return true;
    }
    return false;
  }

  void applyCoupon() => applyCouponCode(_couponCode);

  bool canAddProduct(GroceryProduct product, {int extraQty = 1}) {
    if (!product.trackInventory) return true;
    if (product.stock <= 0) return false;
    final idx = _cart.indexWhere((i) => i.product.id == product.id);
    final currentQty = idx >= 0 ? _cart[idx].quantity : 0;
    return currentQty + extraQty <= product.stock;
  }

  bool addToCart(GroceryProduct product) {
    if (!canAddProduct(product)) return false;
    final idx = _cart.indexWhere((i) => i.product.id == product.id);
    if (idx >= 0) {
      _cart[idx].quantity++;
    } else {
      _cart.add(GroceryCartItem(
        product: product,
        discountPercent: product.offerPercent ?? 0,
      ));
    }
    _recentProducts.removeWhere((p) => p.id == product.id);
    _recentProducts.insert(0, product);
    if (_recentProducts.length > 8) _recentProducts.removeLast();
    notifyListeners();
    return true;
  }

  bool updateQuantity(String id, int change) {
    final idx = _cart.indexWhere((i) => i.product.id == id);
    if (idx < 0) return false;
    final nextQty = _cart[idx].quantity + change;
    if (nextQty <= 0) {
      _cart.removeAt(idx);
    } else {
      final product = _cart[idx].product;
      if (product.trackInventory && (product.stock <= 0 || nextQty > product.stock)) {
        return false;
      }
      _cart[idx].quantity = nextQty;
    }
    notifyListeners();
    return true;
  }

  bool setQuantity(String id, int qty) {
    final idx = _cart.indexWhere((i) => i.product.id == id);
    if (idx < 0) return false;
    if (qty <= 0) {
      _cart.removeAt(idx);
    } else {
      final product = _cart[idx].product;
      if (product.trackInventory && (product.stock <= 0 || qty > product.stock)) {
        return false;
      }
      _cart[idx].quantity = qty;
    }
    notifyListeners();
    return true;
  }

  void removeItem(String id) {
    _cart.removeWhere((i) => i.product.id == id);
    notifyListeners();
  }

  void clearCart() {
    _cart.clear();
    _billDiscountPercent = 0;
    _couponCode = '';
    _appliedCoupon = null;
    _salesNote = '';
    _numpadValue = '';
    notifyListeners();
  }

  double get tenderedAmount => double.tryParse(_numpadValue) ?? 0.0;
  double get changeAmount =>
      tenderedAmount >= grandTotal ? (tenderedAmount - grandTotal) : 0.0;
  double get remainingDue =>
      (grandTotal > tenderedAmount && tenderedAmount > 0) ? (grandTotal - tenderedAmount) : 0.0;

  void setTenderedAmount(double amount) {
    if (amount <= 0) {
      _numpadValue = '';
    } else {
      _numpadValue = amount % 1 == 0 ? amount.toInt().toString() : amount.toStringAsFixed(2);
    }
    notifyListeners();
  }

  void setExactTender() {
    setTenderedAmount(grandTotal);
  }

  void numpadPress(String key) {
    if (key == 'C') {
      _numpadValue = '';
    } else if (key == '⌫') {
      if (_numpadValue.isNotEmpty) {
        _numpadValue = _numpadValue.substring(0, _numpadValue.length - 1);
      }
    } else if (key == '.') {
      if (!_numpadValue.contains('.')) {
        _numpadValue = _numpadValue.isEmpty ? '0.' : '$_numpadValue.';
      }
    } else {
      if (_numpadValue == '0' && key != '.') {
        _numpadValue = key == '00' ? '0' : key;
      } else if (_numpadValue.length < 10) {
        _numpadValue += key;
      }
    }
    notifyListeners();
  }

  void clearNumpad() {
    _numpadValue = '';
    notifyListeners();
  }

  /// Kept for backward compatibility if ever needed.
  bool applyNumpadAsQty() {
    if (_cart.isEmpty || _numpadValue.isEmpty) return false;
    final qty = int.tryParse(_numpadValue);
    if (qty == null || qty <= 0) return false;
    _cart.last.quantity = qty;
    _numpadValue = '';
    notifyListeners();
    return true;
  }

  GroceryProduct _groceryProductFromApi(
    Map<String, dynamic> p,
    int fallbackIndex,
  ) {
    final price =
        (p['sellingPrice'] as num?)?.toDouble() ??
        (p['price'] as num?)?.toDouble() ??
        (double.tryParse(p['sellingPrice']?.toString() ?? '') ?? 100.0);
    final rawStock =
        (p['totalStock'] as num?)?.toDouble() ??
        (p['stock'] as num?)?.toDouble() ??
        (p['stockQty'] as num?)?.toDouble() ??
        (p['stock_qty'] as num?)?.toDouble() ??
        0.0;
    final stock = rawStock <= 0 ? 0 : rawStock.toInt();
    final idStr = p['id']?.toString() ?? 'g-$fallbackIndex';
    final rawBarcode = (p['barcode'] ?? p['ean'] ?? p['upc'] ?? '')
        .toString()
        .trim();
    final rawSku = (p['sku'] ?? '').toString().trim();
    final productType = (p['productType'] ?? 'STANDARD')
        .toString()
        .trim()
        .toUpperCase();
    final trackInventory = productType != 'SERVICE';

    return GroceryProduct(
      id: idStr,
      name: p['name']?.toString() ?? 'Grocery Item $fallbackIndex',
      nameBn: p['nameBn']?.toString() ??
          p['name']?.toString() ??
          'মুদি পণ্য $fallbackIndex',
      unit: p['unit'] is Map
          ? (p['unit']['name'] ?? 'pcs').toString()
          : (p['unit']?.toString() ?? 'pcs'),
      unitBn: 'পিস',
      price: price,
      category: p['category'] is Map
          ? (p['category']['name'] ?? 'All Items').toString()
          : (p['category']?.toString() ?? 'All Items'),
      emoji: '🛒',
      imageUrl:
          p['imageUrl']?.toString() ??
          'https://images.unsplash.com/photo-1542838132-92c53300491e?w=300',
      stock: stock,
      barcode: rawBarcode.isNotEmpty
          ? rawBarcode
          : '890100${idStr.padLeft(6, '0')}',
      sku: rawSku,
      trackInventory: trackInventory,
    );
  }

  GroceryProduct? findByBarcodeOrId(String code) {
    final q = code.trim().toLowerCase();
    if (q.isEmpty) {
      return null;
    }
    for (final p in _allProducts) {
      if (p.id.toLowerCase() == q ||
          (p.barcode.isNotEmpty && p.barcode.toLowerCase() == q) ||
          (p.sku.isNotEmpty && p.sku.toLowerCase() == q) ||
          p.name.toLowerCase() == q ||
          p.nameBn.toLowerCase() == q ||
          '890100${p.id.padLeft(6, '0')}' == q) {
        return p;
      }
    }
    return null;
  }

  /// Processes any scanned barcode/QR string (product barcode, SKU, ID,
  /// JSON/URL QR, or coupon QR) against local catalog + live grocery API.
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

    if (parsed.couponCode != null && applyCouponCode(parsed.couponCode!)) {
      final codeUp = parsed.couponCode!.toUpperCase();
      return SmartScanOutcome(
        isSuccess: true,
        rawCode: parsed.raw,
        messageEn: 'Coupon applied: $codeUp',
        messageBn: 'কুপন প্রয়োগ হয়েছে: $codeUp',
      );
    }
    if (parsed.discountPercent != null && parsed.discountPercent! > 0) {
      applyBillDiscount(parsed.discountPercent!);
      final pctText = parsed.discountPercent!.toStringAsFixed(
        parsed.discountPercent! % 1 == 0 ? 0 : 1,
      );
      return SmartScanOutcome(
        isSuccess: true,
        rawCode: parsed.raw,
        messageEn: 'Applied $pctText% bill discount',
        messageBn: '$pctText% ডিসকাউন্ট প্রয়োগ হয়েছে',
      );
    }

    final lookupCode = parsed.lookupCode;
    GroceryProduct? matched = findByBarcodeOrId(lookupCode);

    if (matched == null && lookupCode.isNotEmpty) {
      final apiProduct = await ApiService.instance.lookupProductByCode(
        code: lookupCode,
        businessType: 'grocery',
      );
      if (apiProduct != null) {
        final parsedProd = _groceryProductFromApi(
          apiProduct,
          _allProducts.length,
        );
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
      if (!addToCart(matched)) {
        return SmartScanOutcome(
          isSuccess: false,
          rawCode: parsed.raw,
          messageEn: matched.stock <= 0
              ? '"${matched.name}" is out of stock'
              : 'Max stock (${matched.stock}) reached for "${matched.name}"',
          messageBn: matched.stock <= 0
              ? '"${matched.nameBn}" স্টকে নেই'
              : '"${matched.nameBn}" এর সর্বোচ্চ স্টক (${matched.stock}) পূর্ণ হয়েছে',
        );
      }
      final priceStr = matched.price.toStringAsFixed(2);
      return SmartScanOutcome(
        isSuccess: true,
        rawCode: parsed.raw,
        messageEn: 'Added "${matched.name}" (৳$priceStr)',
        messageBn: 'কার্টে যোগ হয়েছে: ${matched.nameBn} (৳$priceStr)',
      );
    }

    return SmartScanOutcome(
      isSuccess: false,
      rawCode: lookupCode,
      messageEn: 'No product matched "$lookupCode"',
      messageBn: '"$lookupCode" কোডের কোনো পণ্য পাওয়া যায়নি',
    );
  }

  // ── Hold / Recall ──────────────────────────────────────────
  bool holdCurrentBill() {
    if (_cart.isEmpty) return false;
    final id = 'HOLD-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}';
    _heldBills.insert(
      0,
      HeldBill(
        id: id,
        customerName: _customer.name,
        items: _cart
            .map((i) => GroceryCartItem(
                  product: i.product,
                  quantity: i.quantity,
                  discountPercent: i.discountPercent,
                ))
            .toList(),
        billDiscountPercent: _billDiscountPercent,
        couponCode: _couponCode,
        salesNote: _salesNote,
        timestamp: DateTime.now(),
      ),
    );
    clearCart();
    return true;
  }

  void recallBill(HeldBill bill) {
    _cart
      ..clear()
      ..addAll(bill.items.map((i) => GroceryCartItem(
            product: i.product,
            quantity: i.quantity,
            discountPercent: i.discountPercent,
          )));
    _billDiscountPercent = bill.billDiscountPercent;
    _couponCode = bill.couponCode;
    _appliedCoupon = bill.couponCode.isEmpty ? null : bill.couponCode;
    _salesNote = bill.salesNote;
    _heldBills.removeWhere((h) => h.id == bill.id);
    notifyListeners();
  }

  void deleteHeldBill(String id) {
    _heldBills.removeWhere((h) => h.id == id);
    notifyListeners();
  }

  // ── Complete Sale ─────────────────────────────────────────
  Future<CompletedSale> placeSale({
    required String paymentMethod,
    double cashTendered = 0,
  }) async {
    if (_cart.isEmpty) {
      throw Exception('Cart is empty');
    }
    for (final item in _cart) {
      if (item.product.trackInventory &&
          (item.product.stock <= 0 || item.quantity > item.product.stock)) {
        throw Exception(
          item.product.stock <= 0
              ? '${item.product.name} is out of stock'
              : 'Insufficient stock for ${item.product.name} (available: ${item.product.stock})',
        );
      }
    }

    _invoiceSeq++;
    final now = DateTime.now();
    var inv =
        'INV-${now.year.toString().substring(2)}${now.month.toString().padLeft(2, '0')}${now.day.toString().padLeft(2, '0')}-${_invoiceSeq.toString().padLeft(4, '0')}';

    // Sync sale with backend API first so stock validation errors block checkout
    Map<String, dynamic> res;
    try {
      final itemsPayload = _cart.map((c) => {
        'productId': c.product.id,
        'name': c.product.name,
        'qty': c.quantity,
        'unitPrice': c.product.price,
        'lineTotal': c.lineTotal,
      }).toList();

      res = await ApiService.instance.confirmSale(
        payload: {
          'items': itemsPayload,
          'payments': [
            {'method': paymentMethod, 'amount': grandTotal}
          ],
          'subtotal': subtotal,
          'discountTotal': totalDiscount,
          'taxTotal': vat,
          'taxAmount': vat,
          'total': grandTotal,
          'source': 'GROCERY',
          if (_customer.id != 'c0' && _customer.id.isNotEmpty) 'customerId': _customer.id,
          'customerName': _customer.name,
          if (_customer.phone != '—' && _customer.phone.isNotEmpty) 'customerPhone': _customer.phone,
          'note': _salesNote,
        },
        businessType: 'grocery',
      );
      if (res['invoiceNo'] != null) {
        inv = res['invoiceNo'].toString();
      }
    } catch (e) {
      debugPrint('Error confirming grocery sale with API: $e');
      rethrow;
    }

    _invoiceNo = inv;
    final soldItems = _cart
        .map((i) => GroceryCartItem(
              product: i.product,
              quantity: i.quantity,
              discountPercent: i.discountPercent,
            ))
        .toList();

    final sale = CompletedSale(
      id: res['saleId']?.toString() ?? 'SALE-${now.millisecondsSinceEpoch.toString().substring(6)}',
      invoiceNo: inv,
      customerName: _customer.name,
      items: soldItems,
      subtotal: subtotal,
      discount: totalDiscount,
      vat: vat,
      total: grandTotal,
      paymentMethod: paymentMethod,
      cashTendered: cashTendered,
      change: cashTendered > grandTotal ? cashTendered - grandTotal : 0,
      salesNote: _salesNote,
      timestamp: now,
    );

    _completedSales.insert(0, sale);

    for (final sold in soldItems) {
      if (!sold.product.trackInventory) continue;
      final idx = _allProducts.indexWhere((p) => p.id == sold.product.id);
      if (idx >= 0) {
        final cur = _allProducts[idx];
        final nextStock = (cur.stock - sold.quantity).clamp(0, cur.stock);
        _allProducts[idx] = GroceryProduct(
          id: cur.id,
          name: cur.name,
          nameBn: cur.nameBn,
          unit: cur.unit,
          unitBn: cur.unitBn,
          price: cur.price,
          category: cur.category,
          imageUrl: cur.imageUrl,
          emoji: cur.emoji,
          colorHint: cur.colorHint,
          offerPercent: cur.offerPercent,
          stock: nextStock,
          barcode: cur.barcode,
          sku: cur.sku,
          trackInventory: cur.trackInventory,
        );
      }
    }

    // Award loyalty points (~1 pt per 10 taka)
    if (_customer.id != 'c0') {
      final pts = (sale.total / 10).floor();
      final updated = GroceryCustomer(
        id: _customer.id,
        name: _customer.name,
        nameBn: _customer.nameBn,
        phone: _customer.phone,
        loyaltyPoints: _customer.loyaltyPoints + pts,
      );
      _customer = updated;
    }
    clearCart();
    unawaited(loadProducts(businessType: 'grocery'));
    return sale;
  }
}
