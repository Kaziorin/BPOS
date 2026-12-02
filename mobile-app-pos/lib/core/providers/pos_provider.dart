import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import '../models/auth_user.dart';
import '../models/menu_item.dart';
import '../services/api_service.dart';

enum PosScanResultType { productAdded, tableSelected, couponApplied, notFound }

class PosScanResult {
  final PosScanResultType type;
  final String rawCode;
  final String messageEn;
  final String messageBn;
  final MenuItem? item;
  final String? tableNumber;
  final String? couponCode;

  const PosScanResult({
    required this.type,
    required this.rawCode,
    required this.messageEn,
    required this.messageBn,
    this.item,
    this.tableNumber,
    this.couponCode,
  });

  bool get isSuccess => type != PosScanResultType.notFound;
  String message(String locale) => locale == 'bn' ? messageBn : messageEn;
}

class POSProvider extends ChangeNotifier {
  String _selectedCategory = 'all';
  String _selectedOrderType = 'dine_in';
  String _viewMode = 'grid'; // grid or list
  String _searchQuery = '';

  String _tableNumber = 'T-01';
  String? _selectedTableId;
  int _guests = 4;
  String _waiterKey = 'waiter_1';
  String? _waiterId;
  String _waiterName = '';

  List<CartItem> _cartItems = [];
  bool _isOrderSummaryVisible = true;

  // Notes & Discounts
  String _orderNote = '';
  String _kitchenNote = '';
  double _discountPercent = 0.0;
  double _discountAmount = 0.0;
  String? _appliedCoupon;

  // Live Backend Catalog, Tables & Staff
  List<MenuItem> _liveMenuItems = [];
  List<MenuCategory> _liveCategories = [];
  List<Map<String, dynamic>> _tables = [];
  List<Map<String, dynamic>> _staffList = [];
  bool _isLoadingProducts = false;
  bool _isLoadingTables = false;
  bool _isLoadingStaff = false;
  bool _hasLoadedFromApi = false;
  String? _activeSessionKey;
  String _currentBusinessType = 'restaurant';

  bool get isLoadingProducts => _isLoadingProducts;
  bool get isLoadingTables => _isLoadingTables;
  bool get isLoadingStaff => _isLoadingStaff;
  bool get hasLoadedFromApi => _hasLoadedFromApi;
  List<MenuItem> get liveMenuItems => _liveMenuItems;
  List<MenuCategory> get categories => _hasLoadedFromApi
      ? _liveCategories
      : (_liveCategories.isNotEmpty ? _liveCategories : AppData.categories);
  List<Map<String, dynamic>> get tables => _tables;
  List<Map<String, dynamic>> get staffList => _staffList;
  String? get selectedTableId => _selectedTableId;
  String? get waiterId => _waiterId;
  String get waiterDisplayName =>
      _waiterName.isNotEmpty ? _waiterName : _waiterKey;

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
      if (activeBusiness == 'restaurant' ||
          user.businessTypes.contains('restaurant')) {
        Future.microtask(() => loadProducts(businessType: 'restaurant'));
      }
    }
  }

  void resetSession({bool notify = true}) {
    _activeSessionKey = null;
    _hasLoadedFromApi = false;
    _liveMenuItems = [];
    _liveCategories = [];
    _tables = [];
    _staffList = [];
    _cartItems = [];
    _heldOrders.clear();
    _completedOrders.clear();
    _selectedCategory = 'all';
    _searchQuery = '';
    _selectedTableId = null;
    _discountPercent = 0.0;
    _discountAmount = 0.0;
    _appliedCoupon = null;
    if (notify) notifyListeners();
  }

  Future<void> loadProducts({String businessType = 'restaurant'}) async {
    if (!ApiService.instance.isAuthenticated) return;
    _currentBusinessType = businessType;
    _isLoadingProducts = true;
    notifyListeners();

    try {
      final results = await Future.wait([
        ApiService.instance.fetchDefaultTaxRate(businessType: businessType),
        ApiService.instance.fetchProductsResult(businessType: businessType),
        ApiService.instance.fetchCategories(businessType: businessType),
        ApiService.instance.fetchRestaurantTables(),
        ApiService.instance.fetchEmployees(businessType: businessType),
      ]);

      _taxRate = results[0] as double;
      final prodRes = results[1] as ({bool ok, List<Map<String, dynamic>> items});
      final rawCategories = results[2] as List<Map<String, dynamic>>;
      final rawTables = results[3] as List<Map<String, dynamic>>;
      final rawStaff = results[4] as List<Map<String, dynamic>>;

      if (prodRes.ok) {
        _hasLoadedFromApi = true;
        _liveMenuItems = prodRes.items.asMap().entries.map((entry) {
          return MenuItem.fromApiJson(entry.value, entry.key + 1);
        }).toList();
      }

      _buildCategories(rawCategories);
      _applyTables(rawTables);
      _applyStaff(rawStaff);
    } catch (e) {
      debugPrint('Error loading POS products: $e');
    } finally {
      _isLoadingProducts = false;
      notifyListeners();
    }
  }

  void _buildCategories(List<Map<String, dynamic>> rawCategories) {
    final built = <MenuCategory>[
      const MenuCategory(
        id: 'all',
        name: 'All Items',
        nameBn: 'সব আইটেম',
        icon: 'grid',
      ),
      const MenuCategory(
        id: 'popular',
        name: 'Popular',
        nameBn: 'জনপ্রিয়',
        icon: 'star',
      ),
    ];
    final seen = <String>{'all', 'popular'};

    for (final c in rawCategories) {
      final name = (c['name'] ?? '').toString().trim();
      if (name.isEmpty) continue;
      final normId = name.toLowerCase().replaceAll(' ', '_');
      if (seen.add(normId)) {
        built.add(
          MenuCategory(
            id: normId,
            name: name,
            nameBn: name,
            icon: (c['icon'] ?? 'restaurant').toString(),
          ),
        );
      }
    }

    for (final item in _liveMenuItems) {
      final normId = item.category.trim().toLowerCase();
      if (normId.isNotEmpty && normId != 'all' && seen.add(normId)) {
        final display = normId
            .split('_')
            .where((w) => w.isNotEmpty)
            .map((w) => w[0].toUpperCase() + w.substring(1))
            .join(' ');
        built.add(
          MenuCategory(
            id: normId,
            name: display,
            nameBn: display,
            icon: 'restaurant',
          ),
        );
      }
    }

    _liveCategories = built;
  }

  void _applyTables(List<Map<String, dynamic>> rawTables) {
    if (rawTables.isEmpty) return;
    _tables = rawTables;
    final match = _tables.firstWhere(
      (t) => (t['tableNo'] ?? '').toString() == _tableNumber,
      orElse: () => _tables.firstWhere(
        (t) => (t['status'] ?? '').toString().toUpperCase() == 'AVAILABLE',
        orElse: () => _tables.first,
      ),
    );
    _selectedTableId = match['id']?.toString();
    _tableNumber = (match['tableNo'] ?? _tableNumber).toString();
  }

  void _applyStaff(List<Map<String, dynamic>> rawStaff) {
    if (rawStaff.isEmpty) return;
    _staffList = rawStaff;
    if (_waiterId == null && _staffList.isNotEmpty) {
      final first = _staffList.first;
      _waiterId = first['id']?.toString();
      final fullName = _formatStaffName(first);
      if (fullName.isNotEmpty) {
        _waiterName = fullName;
        _waiterKey = fullName;
      }
    }
  }

  String _formatStaffName(Map<String, dynamic> emp) {
    final first = (emp['firstName'] ?? emp['name'] ?? '').toString().trim();
    final last = (emp['lastName'] ?? '').toString().trim();
    return [first, last].where((s) => s.isNotEmpty).join(' ').trim();
  }

  Future<void> refreshTables() async {
    _isLoadingTables = true;
    notifyListeners();
    try {
      final rawTables = await ApiService.instance.fetchRestaurantTables();
      _applyTables(rawTables);
    } finally {
      _isLoadingTables = false;
      notifyListeners();
    }
  }

  Future<void> refreshStaff() async {
    _isLoadingStaff = true;
    notifyListeners();
    try {
      final rawStaff = await ApiService.instance.fetchEmployees(
        businessType: _currentBusinessType,
      );
      _applyStaff(rawStaff);
    } finally {
      _isLoadingStaff = false;
      notifyListeners();
    }
  }

  // Held & Completed Orders
  final List<HeldOrder> _heldOrders = [];
  final List<CompletedOrder> _completedOrders = [];

  // Available coupons
  static final List<CouponModel> availableCoupons = [
    const CouponModel(
      code: 'SAVE10',
      description: 'Get 10% OFF on all menu items',
      discountPercentage: 10.0,
    ),
    const CouponModel(
      code: 'FEAST20',
      description: 'Get 20% OFF on orders over ৳25',
      discountPercentage: 20.0,
    ),
    const CouponModel(
      code: 'WELCOME5',
      description: '৳5.00 Flat Discount',
      fixedDiscountAmount: 5.0,
    ),
  ];

  POSProvider() {
    _cartItems = [];
  }

  bool _isMobileSearchOpen = false;

  // Getters
  String get selectedCategory => _selectedCategory;
  String get selectedOrderType => _selectedOrderType;
  String get viewMode => _viewMode;
  String get searchQuery => _searchQuery;
  bool get isMobileSearchOpen => _isMobileSearchOpen;

  void toggleMobileSearch() {
    _isMobileSearchOpen = !_isMobileSearchOpen;
    if (!_isMobileSearchOpen) {
      _searchQuery = '';
    }
    notifyListeners();
  }

  void setMobileSearchOpen(bool open) {
    _isMobileSearchOpen = open;
    if (!open) {
      _searchQuery = '';
    }
    notifyListeners();
  }

  String get tableNumber => _tableNumber;
  int get guests => _guests;
  String get waiterKey => _waiterKey;

  List<CartItem> get cartItems => _cartItems;
  bool get isOrderSummaryVisible => _isOrderSummaryVisible;

  String get orderNote => _orderNote;
  String get kitchenNote => _kitchenNote;
  double get discountPercent => _discountPercent;
  double get discountAmount => _discountAmount;
  String? get appliedCoupon => _appliedCoupon;

  List<HeldOrder> get heldOrders => List.unmodifiable(_heldOrders);
  List<CompletedOrder> get completedOrders =>
      List.unmodifiable(_completedOrders);

  List<MenuItem> get filteredMenuItems {
    List<MenuItem> items = _hasLoadedFromApi
        ? _liveMenuItems
        : (_liveMenuItems.isNotEmpty ? _liveMenuItems : AppData.menuItems);

    // ক্যাটাগরি ফিল্টার
    if (_selectedCategory == 'popular') {
      final popItems = items.where((item) => item.isPopular).toList();
      items = popItems.isNotEmpty ? popItems : items;
    } else if (_selectedCategory != 'all') {
      final catFiltered = items
          .where(
            (item) =>
                item.category.toLowerCase() ==
                    _selectedCategory.toLowerCase() ||
                item.category.toLowerCase().contains(
                  _selectedCategory.toLowerCase(),
                ) ||
                _selectedCategory.toLowerCase().contains(
                  item.category.toLowerCase(),
                ),
          )
          .toList();
      items = catFiltered;
    }

    // সার্চ ফিল্টার (ইংরেজি ও বাংলা উভয় নামেই সার্চ হবে)
    if (_searchQuery.isNotEmpty) {
      final query = _searchQuery.toLowerCase();
      items = items
          .where(
            (item) =>
                item.name.toLowerCase().contains(query) ||
                item.nameBn.toLowerCase().contains(query) ||
                item.sku.toLowerCase().contains(query) ||
                item.barcode.toLowerCase().contains(query),
          )
          .toList();
    }
    return items;
  }

  // Calculations
  double get subtotal =>
      _cartItems.fold(0, (sum, item) => sum + item.totalPrice);

  double get discountValue {
    double percentDiscount = (subtotal * _discountPercent) / 100.0;
    double totalDisc = percentDiscount + _discountAmount;
    return totalDisc > subtotal ? subtotal : totalDisc;
  }

  double _taxRate = 0.15;
  double _serviceChargePercent = 3.0;

  double get subtotalAfterDiscount => subtotal - discountValue;

  double get taxRatePct => _taxRate * 100;
  double get serviceChargePercent => _serviceChargePercent;
  double get tax => subtotalAfterDiscount * _taxRate;
  double get serviceCharge =>
      subtotalAfterDiscount * (_serviceChargePercent / 100.0);
  double get totalPayable => subtotalAfterDiscount + tax + serviceCharge;
  int get totalItemCount =>
      _cartItems.fold(0, (sum, item) => sum + item.quantity);

  void setServiceChargePercent(double pct) {
    _serviceChargePercent = pct;
    notifyListeners();
  }

  Future<bool> sendKotToKitchen() async {
    if (_cartItems.isEmpty) return false;
    final itemsPayload = _cartItems
        .map(
          (ci) => {
            'productId': ci.menuItem.productId ?? ci.menuItem.id.toString(),
            'name': ci.menuItem.name,
            'qty': ci.quantity,
            'notes': ci.note,
            'modifiers': ci.modifiers,
          },
        )
        .toList();

    final staffLabel = waiterDisplayName;
    final notes = _orderNote.isNotEmpty
        ? '$_orderNote | Table: $_tableNumber | Guests: $_guests | Waiter: $staffLabel'
        : 'Table: $_tableNumber | Guests: $_guests | Waiter: $staffLabel';

    await ApiService.instance.sendRestaurantKot(
      items: itemsPayload,
      tableId: _selectedTableId ?? _tableNumber,
      orderType: _selectedOrderType,
      notes: notes,
    );

    if (_selectedTableId != null && _selectedTableId!.isNotEmpty) {
      await ApiService.instance.updateRestaurantTableStatus(
        tableId: _selectedTableId!,
        status: 'PREPARING',
        waiterUserId: _waiterId,
      );
      await refreshTables();
    }

    _orderNote = '';
    notifyListeners();
    return true;
  }

  // Setters & Actions
  void selectCategory(String categoryId) {
    _selectedCategory = categoryId;
    notifyListeners();
  }

  void selectOrderType(String orderType) {
    _selectedOrderType = orderType;
    notifyListeners();
  }

  void setViewMode(String mode) {
    _viewMode = mode;
    notifyListeners();
  }

  void setSearchQuery(String query) {
    _searchQuery = query;
    notifyListeners();
  }

  void selectTable(String table, {String? tableId}) {
    _tableNumber = table;
    if (tableId != null) {
      _selectedTableId = tableId;
    } else {
      final found = _tables
          .where((t) => (t['tableNo'] ?? '').toString() == table)
          .toList();
      _selectedTableId = found.isNotEmpty
          ? found.first['id']?.toString()
          : null;
    }
    notifyListeners();
  }

  void selectWaiter(String waiterKey, {String? waiterId, String? displayName}) {
    _waiterKey = waiterKey;
    _waiterId = waiterId;
    _waiterName = displayName ?? waiterKey;
    notifyListeners();
  }

  void setGuests(int count) {
    if (count >= 1) {
      _guests = count;
      notifyListeners();
    }
  }

  void incrementGuests() {
    _guests++;
    notifyListeners();
  }

  void decrementGuests() {
    if (_guests > 1) {
      _guests--;
      notifyListeners();
    }
  }

  int _cartQtyForMenuItem(MenuItem item) {
    return _cartItems
        .where((c) => c.menuItem.id == item.id && c.menuItem.productId == item.productId)
        .fold<int>(0, (sum, c) => sum + c.quantity);
  }

  bool canAddMenuItem(MenuItem item, {int extraQty = 1}) {
    if (!item.trackInventory) return true;
    if (item.stock <= 0) return false;
    return _cartQtyForMenuItem(item) + extraQty <= item.stock;
  }

  bool addToCart(
    MenuItem item, {
    List<String>? selectedModifiers,
    double extraPrice = 0.0,
    String note = '',
  }) {
    if (!canAddMenuItem(item)) return false;
    // If it has modifiers, we look for an exact match or add new
    final existingIndex = _cartItems.indexWhere(
      (c) =>
          c.menuItem.id == item.id &&
          _listEquals(c.modifiers, selectedModifiers ?? []) &&
          c.note == note,
    );

    if (existingIndex != -1) {
      _cartItems[existingIndex].quantity++;
    } else {
      _cartItems.add(
        CartItem(
          menuItem: item,
          modifiers: selectedModifiers ?? [],
          extraPricePerUnit: extraPrice,
          note: note,
        ),
      );
    }
    notifyListeners();
    return true;
  }

  /// Resolves any scanned QR or Barcode (product barcode/SKU/ID, table QR, or coupon QR)
  /// against both local catalog and live backend API, updating the active POS session.
  Future<PosScanResult> processScannedCode(String rawInput) async {
    final trimmed = rawInput.trim();
    if (trimmed.isEmpty) {
      return const PosScanResult(
        type: PosScanResultType.notFound,
        rawCode: '',
        messageEn: 'Empty code scanned',
        messageBn: 'খালি কোড স্ক্যান হয়েছে',
      );
    }

    String lookupCode = trimmed;
    String? explicitTable;
    String? explicitCoupon;

    // 1. Parse JSON QR payloads: {"sku":"..."}, {"barcode":"..."}, {"table":"T-04"}, {"coupon":"SAVE10"}
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        final decoded = jsonDecode(trimmed);
        if (decoded is Map) {
          final tableVal =
              decoded['table'] ?? decoded['tableNo'] ?? decoded['tableNumber'];
          final couponVal =
              decoded['coupon'] ?? decoded['couponCode'] ?? decoded['promo'];
          final prodVal =
              decoded['barcode'] ??
              decoded['sku'] ??
              decoded['productId'] ??
              decoded['code'];
          if (tableVal != null && tableVal.toString().trim().isNotEmpty) {
            explicitTable = tableVal.toString().trim();
          }
          if (couponVal != null && couponVal.toString().trim().isNotEmpty) {
            explicitCoupon = couponVal.toString().trim();
          }
          if (prodVal != null && prodVal.toString().trim().isNotEmpty) {
            lookupCode = prodVal.toString().trim();
          }
        }
      } catch (_) {}
    } else if (trimmed.startsWith('http://') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('salepay://')) {
      // 2. Parse URL QR codes (e.g. https://store.salepay.shop/menu?table=T-04 or ?sku=RST-01)
      final uri = Uri.tryParse(trimmed);
      if (uri != null) {
        final q = uri.queryParameters;
        if ((q['table'] ?? q['tableNo'])?.isNotEmpty == true) {
          explicitTable = (q['table'] ?? q['tableNo'])!.trim();
        }
        if ((q['coupon'] ?? q['promo'])?.isNotEmpty == true) {
          explicitCoupon = (q['coupon'] ?? q['promo'])!.trim();
        }
        if ((q['barcode'] ?? q['sku'] ?? q['productId'] ?? q['item'])
                ?.isNotEmpty ==
            true) {
          lookupCode =
              (q['barcode'] ?? q['sku'] ?? q['productId'] ?? q['item'])!.trim();
        } else if (uri.pathSegments.isNotEmpty) {
          lookupCode = uri.pathSegments.last.trim();
        }
      }
    } else {
      // 3. Parse prefixed QR strings: TABLE:T-02, COUPON:SAVE10, SKU:..., BARCODE:...
      final upper = trimmed.toUpperCase();
      if (upper.startsWith('TABLE:')) {
        explicitTable = trimmed.substring(6).trim();
      } else if (upper.startsWith('COUPON:') || upper.startsWith('PROMO:')) {
        explicitCoupon = trimmed.substring(trimmed.indexOf(':') + 1).trim();
      } else if (upper.startsWith('SKU:') ||
          upper.startsWith('BARCODE:') ||
          upper.startsWith('ITEM:')) {
        lookupCode = trimmed.substring(trimmed.indexOf(':') + 1).trim();
      }
    }

    // A. Explicit Table QR match
    if (explicitTable != null && explicitTable.isNotEmpty) {
      return _selectScannedTable(explicitTable, trimmed);
    }

    // B. Explicit Coupon QR match
    if (explicitCoupon != null && explicitCoupon.isNotEmpty) {
      if (applyCoupon(explicitCoupon)) {
        final codeUp = explicitCoupon.toUpperCase();
        return PosScanResult(
          type: PosScanResultType.couponApplied,
          rawCode: trimmed,
          couponCode: codeUp,
          messageEn: 'Coupon applied: $codeUp',
          messageBn: 'কুপন প্রয়োগ হয়েছে: $codeUp',
        );
      }
    }

    // C. Search loaded POS catalog (live API products + fallback) by barcode, SKU, productId, or exact name
    final norm = lookupCode.toLowerCase();
    final catalog = _liveMenuItems.isNotEmpty
        ? _liveMenuItems
        : AppData.menuItems;

    MenuItem? matched;
    for (final item in catalog) {
      if ((item.barcode.isNotEmpty && item.barcode.toLowerCase() == norm) ||
          (item.sku.isNotEmpty && item.sku.toLowerCase() == norm) ||
          (item.productId != null && item.productId!.toLowerCase() == norm) ||
          item.id.toString() == lookupCode) {
        matched = item;
        break;
      }
    }

    // Exact name match fallback (helpful for QR stickers containing dish name)
    matched ??= catalog.cast<MenuItem?>().firstWhere(
      (item) =>
          item != null &&
          (item.name.toLowerCase() == norm ||
              item.nameBn.toLowerCase() == norm),
      orElse: () => null,
    );

    // D. If not in local cache, query live backend API (/v1/products?search=code)
    if (matched == null) {
      final remoteJson = await ApiService.instance.lookupProductByCode(
        code: lookupCode,
        businessType: _currentBusinessType,
      );
      if (remoteJson != null) {
        final nextId = _liveMenuItems.length + 1000;
        final remoteItem = MenuItem.fromApiJson(remoteJson, nextId);
        final alreadyIdx = _liveMenuItems.indexWhere(
          (m) =>
              m.productId != null &&
              remoteItem.productId != null &&
              m.productId == remoteItem.productId,
        );
        if (alreadyIdx != -1) {
          matched = _liveMenuItems[alreadyIdx];
        } else {
          _liveMenuItems.add(remoteItem);
          matched = remoteItem;
        }
      }
    }

    if (matched != null) {
      if (!addToCart(matched)) {
        return PosScanResult(
          type: PosScanResultType.notFound,
          rawCode: trimmed,
          item: matched,
          messageEn: matched.stock <= 0
              ? '"${matched.name}" is out of stock'
              : 'Max stock (${matched.stock}) reached for "${matched.name}"',
          messageBn: matched.stock <= 0
              ? '"${matched.localizedName('bn')}" স্টকে নেই'
              : '"${matched.localizedName('bn')}" এর সর্বোচ্চ স্টক (${matched.stock}) পূর্ণ হয়েছে',
        );
      }
      return PosScanResult(
        type: PosScanResultType.productAdded,
        rawCode: trimmed,
        item: matched,
        messageEn:
            'Added: ${matched.name} (৳${matched.price.toStringAsFixed(0)})',
        messageBn:
            'কার্টে যোগ হয়েছে: ${matched.localizedName('bn')} (৳${matched.price.toStringAsFixed(0)})',
      );
    }

    // E. Check if plain scanned code matches an active Restaurant Table (e.g. "T-01", "T-04")
    final tableMatch = _tables.where((t) {
      final tNo = (t['tableNo'] ?? '').toString().trim().toLowerCase();
      final tId = (t['id'] ?? '').toString().trim().toLowerCase();
      return tNo == norm || tId == norm;
    }).toList();
    if (tableMatch.isNotEmpty ||
        RegExp(r'^T-\d{1,3}$', caseSensitive: false).hasMatch(lookupCode)) {
      return _selectScannedTable(lookupCode.toUpperCase(), trimmed);
    }

    // F. Check if plain scanned code matches a valid Coupon
    if (applyCoupon(lookupCode)) {
      final codeUp = lookupCode.toUpperCase();
      return PosScanResult(
        type: PosScanResultType.couponApplied,
        rawCode: trimmed,
        couponCode: codeUp,
        messageEn: 'Coupon applied: $codeUp',
        messageBn: 'কুপন প্রয়োগ হয়েছে: $codeUp',
      );
    }

    return PosScanResult(
      type: PosScanResultType.notFound,
      rawCode: trimmed,
      messageEn: 'No item, table, or coupon matched "$lookupCode"',
      messageBn: '"$lookupCode" এর সাথে কোনো আইটেম, টেবিল বা কুপন মেলেনি',
    );
  }

  PosScanResult _selectScannedTable(String tableCode, String rawCode) {
    final norm = tableCode.trim().toLowerCase();
    Map<String, dynamic>? matchedTable;
    for (final t in _tables) {
      final tNo = (t['tableNo'] ?? '').toString().trim().toLowerCase();
      final tId = (t['id'] ?? '').toString().trim().toLowerCase();
      if (tNo == norm || tId == norm) {
        matchedTable = t;
        break;
      }
    }
    final resolvedNo = (matchedTable?['tableNo'] ?? tableCode)
        .toString()
        .trim();
    final resolvedId = matchedTable?['id']?.toString();
    selectOrderType('dine_in');
    selectTable(resolvedNo, tableId: resolvedId);
    return PosScanResult(
      type: PosScanResultType.tableSelected,
      rawCode: rawCode,
      tableNumber: resolvedNo,
      messageEn: 'Table selected: $resolvedNo (Dine-In)',
      messageBn: 'টেবিল নির্বাচিত হয়েছে: $resolvedNo (ডাইন-ইন)',
    );
  }

  bool _listEquals(List<String> a, List<String> b) {
    if (a.length != b.length) return false;
    for (int i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }

  void removeFromCart(CartItem item) {
    _cartItems.remove(item);
    notifyListeners();
  }

  bool incrementQuantity(CartItem item) {
    if (!canAddMenuItem(item.menuItem)) return false;
    item.quantity++;
    notifyListeners();
    return true;
  }

  void decrementQuantity(CartItem item) {
    if (item.quantity > 1) {
      item.quantity--;
    } else {
      _cartItems.remove(item);
    }
    notifyListeners();
  }

  // ID-based methods for simple grid interactions (affects base item with no modifiers or first found)
  bool incrementById(int itemId) {
    final index = _cartItems.indexWhere((c) => c.menuItem.id == itemId);
    if (index == -1) return false;
    if (!canAddMenuItem(_cartItems[index].menuItem)) return false;
    _cartItems[index].quantity++;
    notifyListeners();
    return true;
  }

  void decrementById(int itemId) {
    final index = _cartItems.indexWhere((c) => c.menuItem.id == itemId);
    if (index != -1) {
      if (_cartItems[index].quantity > 1) {
        _cartItems[index].quantity--;
      } else {
        _cartItems.removeAt(index);
      }
      notifyListeners();
    }
  }

  void clearCart() {
    _cartItems.clear();
    _discountPercent = 0.0;
    _discountAmount = 0.0;
    _appliedCoupon = null;
    _orderNote = '';
    _kitchenNote = '';
    notifyListeners();
  }

  void toggleOrderSummary() {
    _isOrderSummaryVisible = !_isOrderSummaryVisible;
    notifyListeners();
  }

  bool isInCart(int itemId) {
    return _cartItems.any((c) => c.menuItem.id == itemId);
  }

  int getQuantity(int itemId) {
    final index = _cartItems.indexWhere((c) => c.menuItem.id == itemId);
    return index != -1 ? _cartItems[index].quantity : 0;
  }

  // Notes
  void setOrderNote(String note) {
    _orderNote = note;
    notifyListeners();
  }

  void setKitchenNote(String note) {
    _kitchenNote = note;
    notifyListeners();
  }

  // Coupons & Discounts
  bool applyCoupon(String code) {
    final cleanCode = code.trim().toUpperCase();
    final found = availableCoupons.firstWhere(
      (c) => c.code == cleanCode,
      orElse: () => const CouponModel(code: '', description: ''),
    );

    if (found.code.isNotEmpty) {
      _appliedCoupon = found.code;
      if (found.fixedDiscountAmount != null) {
        _discountAmount = found.fixedDiscountAmount!;
        _discountPercent = 0.0;
      } else {
        _discountPercent = found.discountPercentage;
        _discountAmount = 0.0;
      }
      notifyListeners();
      return true;
    }
    return false;
  }

  void removeCoupon() {
    _appliedCoupon = null;
    _discountPercent = 0.0;
    _discountAmount = 0.0;
    notifyListeners();
  }

  void applyDiscount({double? percent, double? amount}) {
    if (percent != null) {
      _discountPercent = percent;
      _discountAmount = 0.0;
      _appliedCoupon = 'Custom ${percent.toStringAsFixed(0)}%';
    } else if (amount != null) {
      _discountAmount = amount;
      _discountPercent = 0.0;
      _appliedCoupon = 'Custom ৳${amount.toStringAsFixed(2)}';
    }
    notifyListeners();
  }

  // Custom Item
  void addCustomItem(MenuItem newItem) {
    AppData.menuItems.add(newItem);
    addToCart(newItem);
  }

  // Hold & Recall
  bool holdCurrentOrder() {
    if (_cartItems.isEmpty) return false;

    final id =
        'HOLD-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}';
    final heldOrder = HeldOrder(
      id: id,
      tableNumber: _tableNumber,
      waiter: _waiterKey,
      guests: _guests,
      orderType: _selectedOrderType,
      items: List.from(_cartItems),
      note: _orderNote,
      timestamp: DateTime.now(),
    );

    _heldOrders.insert(0, heldOrder);
    _cartItems.clear();
    _orderNote = '';
    _kitchenNote = '';
    _discountPercent = 0.0;
    _discountAmount = 0.0;
    _appliedCoupon = null;
    notifyListeners();
    return true;
  }

  void recallOrder(HeldOrder order) {
    _cartItems = List.from(order.items);
    _tableNumber = order.tableNumber;
    _waiterKey = order.waiter;
    _guests = order.guests;
    _selectedOrderType = order.orderType;
    _orderNote = order.note;
    _heldOrders.removeWhere((h) => h.id == order.id);
    notifyListeners();
  }

  void deleteHeldOrder(String id) {
    _heldOrders.removeWhere((h) => h.id == id);
    notifyListeners();
  }

  void transferTable(String newTable) {
    _tableNumber = newTable;
    notifyListeners();
  }

  // Complete / Place Order
  Future<CompletedOrder> placeOrder({
    required String paymentMethod,
    double? paidAmount,
    double? changeAmount,
    String? customerName,
    String? customerPhone,
    String? trxId,
  }) async {
    if (_cartItems.isEmpty) {
      throw Exception('Cart is empty');
    }
    final Map<String, ({MenuItem item, int qty})> qtyByProduct = {};
    for (final c in _cartItems) {
      if (!c.menuItem.trackInventory) continue;
      final key = c.menuItem.productId ?? 'id-${c.menuItem.id}';
      final prev = qtyByProduct[key]?.qty ?? 0;
      qtyByProduct[key] = (item: c.menuItem, qty: prev + c.quantity);
    }
    for (final entry in qtyByProduct.values) {
      if (entry.item.stock <= 0 || entry.qty > entry.item.stock) {
        throw Exception(
          entry.item.stock <= 0
              ? '${entry.item.name} is out of stock'
              : 'Insufficient stock for ${entry.item.name} (available: ${entry.item.stock})',
        );
      }
    }

    final orderId =
        'ORD-${DateTime.now().millisecondsSinceEpoch.toString().substring(6)}';
    String finalInvoiceNo = orderId;

    try {
      final payload = {
        'items': _cartItems
            .map(
              (c) => {
                'productId':
                    c.menuItem.productId ??
                    '012daf9f-b4c0-11f1-a8d2-30560f11c951',
                'variantId': null,
                'name': c.menuItem.name,
                'qty': c.quantity,
                'unitPrice': c.menuItem.price,
                'discountAmount': 0,
                'lineTotal': c.totalPrice,
              },
            )
            .toList(),
        'payments': [
          {
            'method': paymentMethod.toUpperCase().contains('CASH')
                ? 'CASH'
                : paymentMethod.toUpperCase().contains('CARD')
                ? 'CARD'
                : 'BKASH',
            'amount': paidAmount ?? totalPayable,
          },
        ],
        'discountTotal': discountValue,
        'serviceCharge': serviceCharge,
        'source': 'RESTAURANT',
        'customerName': customerName,
        'customerPhone': customerPhone,
        'note':
            'Restaurant POS | Table: $_tableNumber | Guests: $_guests | Waiter: $waiterDisplayName | ${trxId != null ? 'Trx: $trxId' : ''}',
      };

      final res = await ApiService.instance.confirmSale(
        payload: payload,
        businessType: _currentBusinessType,
      );

      if (res['invoiceNo'] != null) {
        finalInvoiceNo = res['invoiceNo'].toString();
      }
      if (_selectedTableId != null &&
          _selectedTableId!.isNotEmpty &&
          _selectedOrderType == 'dine_in') {
        await ApiService.instance.updateRestaurantTableStatus(
          tableId: _selectedTableId!,
          status: 'AVAILABLE',
        );
        await refreshTables();
      }
    } catch (e) {
      debugPrint('Error placing order to backend: $e');
      rethrow;
    }

    final soldItems = List<CartItem>.from(_cartItems);
    for (final entry in qtyByProduct.values) {
      final idx = _liveMenuItems.indexWhere(
        (m) => m.productId == entry.item.productId && m.id == entry.item.id,
      );
      if (idx >= 0) {
        final cur = _liveMenuItems[idx];
        final nextStock = (cur.stock - entry.qty).clamp(0, cur.stock);
        _liveMenuItems[idx] = cur.copyWith(stock: nextStock);
      }
    }

    final completed = CompletedOrder(
      id: finalInvoiceNo,
      orderType: _selectedOrderType,
      tableNumber: _tableNumber,
      waiter: _waiterKey,
      items: soldItems,
      subtotal: subtotal,
      discount: discountValue,
      tax: tax,
      serviceCharge: serviceCharge,
      total: totalPayable,
      paymentMethod: paymentMethod,
      timestamp: DateTime.now(),
      paidAmount: paidAmount ?? totalPayable,
      changeAmount: changeAmount ?? 0.0,
      customerName: customerName,
      trxId: trxId,
    );

    _completedOrders.insert(0, completed);
    clearCart();
    notifyListeners();
    unawaited(loadProducts(businessType: _currentBusinessType));
    return completed;
  }
}
