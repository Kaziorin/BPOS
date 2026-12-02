import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../models/auth_user.dart';
import '../models/sales_order_model.dart';

class ApiHttpException implements Exception {
  final int statusCode;
  final String message;
  final String? code;

  const ApiHttpException({
    required this.statusCode,
    required this.message,
    this.code,
  });

  bool get isMobileAccessBlocked =>
      statusCode == 403 &&
      (code == 'MOBILE_ACCESS_DENIED' || code == 'SUBSCRIPTION_INACTIVE');

  @override
  String toString() => message;
}

class ApiService {
  ApiService._();
  static final ApiService instance = ApiService._();

  static const String clientAppHeader = 'mobile-pos';

  // For Chrome/Web and Desktop, localhost:4000 is standard.
  String _baseUrl = 'http://localhost:4000/api';
  String? _authToken;
  String? _tenantId;
  bool _isSuperAdmin = false;

  void Function(String reason, String? code)? onAccessBlocked;

  String get baseUrl => _baseUrl;
  String? get tenantId => _tenantId;
  String? get authToken => _authToken;
  bool get isAuthenticated => (_authToken ?? '').isNotEmpty;
  bool get isSuperAdmin => _isSuperAdmin;

  void setBaseUrl(String url) {
    _baseUrl = url.replaceAll(RegExp(r'/+$'), '');
  }

  void setAuth(String token, String? tenantId, {bool isSuperAdmin = false}) {
    _authToken = token;
    _tenantId = tenantId;
    _isSuperAdmin = isSuperAdmin;
  }

  void clearAuth() {
    _authToken = null;
    _tenantId = null;
    _isSuperAdmin = false;
  }

  // Known demo tenant IDs mapping used ONLY when logged in as platform Super Admin.
  static const Map<String, String> businessTenantIds = {
    'restaurant': '4cc32c14-9fa6-4f42-8ad1-ab847af07e26',
    'pharmacy': 'b8c0b918-b2c6-4f75-b4ba-4a2c7caab607',
    'grocery': '016e517d-5e53-485a-8213-7369ca92cc9f',
    'wholesaler': '0694f066-c130-4aa4-aae6-49db2ba55ea4',
    'wholesale': '0694f066-c130-4aa4-aae6-49db2ba55ea4',
    'retail': '19f2452c-78dc-4309-9a41-6463c93ccaf7',
  };

  /// Normal tenant users ALWAYS resolve strictly to their own [_tenantId].
  /// Platform Super Admin can switch across vertical demo tenants.
  String? resolveTenantId(String businessType) {
    final cleanBiz = businessType.toLowerCase().trim();
    if (_isSuperAdmin && businessTenantIds.containsKey(cleanBiz)) {
      return businessTenantIds[cleanBiz];
    }
    return _tenantId;
  }

  void _checkBlockedResponse(http.Response resp) {
    if (resp.statusCode != 403 || onAccessBlocked == null) return;
    try {
      final decoded = jsonDecode(resp.body);
      if (decoded is Map) {
        final msg =
            (decoded['detail'] ??
                    decoded['error'] ??
                    decoded['message'] ??
                    '')
                .toString();
        final code = decoded['code']?.toString();
        if (code == 'MOBILE_ACCESS_DENIED' ||
            code == 'SUBSCRIPTION_INACTIVE' ||
            msg.toLowerCase().contains('subscription') ||
            msg.toLowerCase().contains('mobile app access')) {
          onAccessBlocked?.call(msg, code);
        }
      }
    } catch (_) {}
  }

  // ── AUTHENTICATION ────────────────────────────────────────────────────────
  Future<AuthUser> login({
    required String email,
    required String password,
  }) async {
    final cleanEmail = email.trim();

    try {
      final uri = Uri.parse('$_baseUrl/auth/login');
      final resp = await http
          .post(
            uri,
            headers: const {
              'Content-Type': 'application/json',
              'X-Client-App': clientAppHeader,
            },
            body: jsonEncode({
              'email': cleanEmail,
              'password': password,
              'client': 'mobile',
            }),
          )
          .timeout(
            const Duration(seconds: 8),
            onTimeout: () => throw const ApiHttpException(
              statusCode: 408,
              message:
                  'সার্ভার সাড়া দিচ্ছে না (Connection Timeout)। ব্যাকএন্ড সার্ভিস চালু আছে কিনা যাচাই করুন।',
            ),
          );

      if (resp.statusCode == 200 || resp.statusCode == 201) {
        final data = jsonDecode(resp.body) as Map<String, dynamic>;
        final user = AuthUser.fromJson(data);
        setAuth(user.token, user.tenantId, isSuperAdmin: user.isSuperAdmin);
        return user;
      }

      String errMsg = 'ভুল ইমেইল বা পাসওয়ার্ড। আবার চেষ্টা করুন।';
      String? errCode;
      try {
        final errData = jsonDecode(resp.body);
        if (errData is Map) {
          errCode = errData['code']?.toString();
          errMsg = errData['error']?.toString() ??
              errData['message']?.toString() ??
              errData['detail']?.toString() ??
              errMsg;
        }
      } catch (_) {}

      throw ApiHttpException(
        statusCode: resp.statusCode,
        message: errMsg,
        code: errCode,
      );
    } on http.ClientException catch (e) {
      debugPrint('ClientException during login: $e');
      throw const ApiHttpException(
        statusCode: 0,
        message:
            'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি (http://localhost:4000)। দয়া করে ব্যাকএন্ড চালু রাখুন।',
      );
    }
  }

  /// Re-validates the active session against `/auth/me` and fetches the latest
  /// tenant subscription & mobile entitlement flags.
  Future<AuthUser> fetchMe() async {
    if ((_authToken ?? '').isEmpty) {
      throw const ApiHttpException(
        statusCode: 401,
        message: 'Not authenticated',
      );
    }
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-Client-App': clientAppHeader,
      'Authorization': 'Bearer $_authToken',
    };
    if (_tenantId != null && _tenantId!.isNotEmpty) {
      headers['X-Tenant-ID'] = _tenantId!;
    }
    final uri = Uri.parse('$_baseUrl/auth/me');
    final resp = await http
        .get(uri, headers: headers)
        .timeout(const Duration(seconds: 8));
    if (resp.statusCode == 200) {
      final decoded = jsonDecode(resp.body);
      final payload = (decoded is Map && decoded['data'] is Map)
          ? Map<String, dynamic>.from(decoded['data'] as Map)
          : Map<String, dynamic>.from(decoded as Map);
      final user = AuthUser.fromJson(payload, token: _authToken);
      setAuth(user.token, user.tenantId, isSuperAdmin: user.isSuperAdmin);
      return user;
    }
    String msg = 'Session expired';
    try {
      final err = jsonDecode(resp.body);
      if (err is Map) {
        msg = (err['detail'] ?? err['error'] ?? err['message'] ?? msg)
            .toString();
      }
    } catch (_) {}
    throw ApiHttpException(statusCode: resp.statusCode, message: msg);
  }

  // ── SALES ORDERS ──────────────────────────────────────────────────────────
  Future<List<SalesOrder>> fetchSalesOrders({
    required String businessType,
    String search = '',
    String status = '',
    String source = '',
    int page = 1,
    int limit = 50,
  }) async {
    if (!isAuthenticated) return [];
    final cleanBiz = businessType.toLowerCase().trim();
    final queryParams = <String, String>{
      'page': page.toString(),
      'limit': limit.toString(),
    };
    if (search.trim().isNotEmpty) queryParams['search'] = search.trim();
    if (status.trim().isNotEmpty && status != 'ALL') queryParams['status'] = status.trim();
    if (source.trim().isNotEmpty && source != 'ALL') queryParams['source'] = source.trim();

    final reqHeaders = await _authHeaders(cleanBiz);

    try {
      final uri = Uri.parse('$_baseUrl/v1/sales/orders').replace(queryParameters: queryParams);
      final resp = await http.get(uri, headers: reqHeaders).timeout(const Duration(seconds: 8));
      _checkBlockedResponse(resp);

      if (resp.statusCode == 200) {
        final data = jsonDecode(resp.body);
        List list = [];
        if (data is Map && data['data'] is List) {
          list = data['data'] as List;
        } else if (data is Map && data['orders'] is List) {
          list = data['orders'] as List;
        } else if (data is List) {
          list = data;
        }

        return list
            .map((e) => SalesOrder.fromJson(e as Map<String, dynamic>, defaultBiz: cleanBiz))
            .toList();
      } else {
        debugPrint('Failed to load orders: status ${resp.statusCode}, body: ${resp.body}');
      }
    } catch (e) {
      debugPrint('Error fetching sales orders from backend: $e');
    }

    return [];
  }

  // ── PRODUCTS (System POS catalog per tenant) ──────────────────────────────
  Future<({bool ok, List<Map<String, dynamic>> items})> fetchProductsResult({
    required String businessType,
    int limit = 200,
  }) async {
    if (!isAuthenticated) {
      return (ok: false, items: const <Map<String, dynamic>>[]);
    }
    final reqHeaders = await _authHeaders(businessType);

    try {
      final uri = Uri.parse('$_baseUrl/v1/products?limit=$limit');
      final resp = await http.get(uri, headers: reqHeaders).timeout(const Duration(seconds: 8));
      _checkBlockedResponse(resp);

      if (resp.statusCode == 200) {
        final data = jsonDecode(resp.body);
        return (ok: true, items: _extractList(data));
      } else {
        debugPrint('Failed to load products: status ${resp.statusCode}, body: ${resp.body}');
      }
    } catch (e) {
      debugPrint('Error fetching products from backend: $e');
    }

    return (ok: false, items: const <Map<String, dynamic>>[]);
  }

  Future<List<Map<String, dynamic>>> fetchProducts({
    required String businessType,
    int limit = 200,
  }) async {
    final res = await fetchProductsResult(businessType: businessType, limit: limit);
    return res.items;
  }

  // ── LIVE BARCODE / SKU / QR PRODUCT LOOKUP ───────────────────────────────
  Future<Map<String, dynamic>?> lookupProductByCode({
    required String code,
    String businessType = 'restaurant',
  }) async {
    final cleanCode = code.trim();
    if (cleanCode.isEmpty || !isAuthenticated) return null;

    final reqHeaders = await _authHeaders(businessType);

    try {
      final encoded = Uri.encodeQueryComponent(cleanCode);
      final uri = Uri.parse('$_baseUrl/v1/products?search=$encoded&limit=15');
      final resp = await http
          .get(uri, headers: reqHeaders)
          .timeout(const Duration(seconds: 6));
      _checkBlockedResponse(resp);

      if (resp.statusCode == 200) {
        final data = jsonDecode(resp.body);
        final list = _extractList(data);
        final norm = cleanCode.toLowerCase();
        for (final map in list) {
          final barcode = (map['barcode'] ?? map['ean'] ?? map['upc'] ?? '')
              .toString()
              .trim()
              .toLowerCase();
          final sku = (map['sku'] ?? '').toString().trim().toLowerCase();
          final id = (map['id'] ?? '').toString().trim().toLowerCase();
          if (barcode == norm || sku == norm || id == norm) {
            return map;
          }
        }
        if (list.length == 1) {
          return list.first;
        }
      }
    } catch (e) {
      debugPrint('Error looking up product by barcode/SKU: $e');
    }
    return null;
  }

  // ── CUSTOMERS ─────────────────────────────────────────────────────────────
  Future<List<Map<String, dynamic>>> fetchCustomers({
    required String businessType,
    String search = '',
    int limit = 50,
  }) async {
    if (!isAuthenticated) return [];
    final reqHeaders = await _authHeaders(businessType);

    try {
      final q = Uri.encodeQueryComponent(search.trim());
      final uri = Uri.parse('$_baseUrl/v1/customers?limit=$limit${q.isNotEmpty ? '&search=$q' : ''}');
      final resp = await http.get(uri, headers: reqHeaders).timeout(const Duration(seconds: 8));
      _checkBlockedResponse(resp);

      if (resp.statusCode == 200) {
        return _extractList(jsonDecode(resp.body));
      }
    } catch (e) {
      debugPrint('Error fetching customers from backend: $e');
    }
    return [];
  }

  // ── TAX RATES ─────────────────────────────────────────────────────────────
  Future<double> fetchDefaultTaxRate({required String businessType}) async {
    if (!isAuthenticated) return 0.15;
    final reqHeaders = await _authHeaders(businessType);

    try {
      final uri = Uri.parse('$_baseUrl/v1/tax/rates');
      final resp = await http.get(uri, headers: reqHeaders).timeout(const Duration(seconds: 10));
      _checkBlockedResponse(resp);
      if (resp.statusCode == 200) {
        final list = _extractList(jsonDecode(resp.body));
        final activeRates = list
            .where((r) =>
                r['status'] == 'ACTIVE' ||
                r['isActive'] == 1 ||
                r['isActive'] == true ||
                r['status'] == null)
            .toList();
        final defaultRate = activeRates.firstWhere(
          (r) => r['isDefault'] == 1 || r['isDefault'] == true,
          orElse: () => activeRates.isNotEmpty ? activeRates.first : <String, dynamic>{},
        );
        if (defaultRate['rate'] != null) {
          final rateVal = (defaultRate['rate'] as num?)?.toDouble() ??
              double.tryParse(defaultRate['rate'].toString()) ??
              15.0;
          return rateVal / 100.0;
        }
      }
    } catch (e) {
      debugPrint('Error fetching tax rate for $businessType: $e');
    }
    return 0.15;
  }

  // ── RESTAURANT KOT (Kitchen Order Ticket) ──────────────────────────────────
  Future<Map<String, dynamic>?> sendRestaurantKot({
    required List<Map<String, dynamic>> items,
    String? tableId,
    String? orderType,
    String? notes,
  }) async {
    if (!isAuthenticated) return null;
    final reqHeaders = await _authHeaders('restaurant');

    try {
      final uri = Uri.parse('$_baseUrl/v1/restaurant/kot');
      final body = {
        'tableId': tableId ?? '',
        'orderType': (orderType ?? 'DINE_IN').toUpperCase().replaceAll('-', '_'),
        'station': 'KITCHEN',
        'notes': notes ?? '',
        'items': items,
      };
      final resp = await http.post(uri, headers: reqHeaders, body: jsonEncode(body)).timeout(const Duration(seconds: 10));
      _checkBlockedResponse(resp);
      if (resp.statusCode == 200 || resp.statusCode == 201) {
        return jsonDecode(resp.body) as Map<String, dynamic>;
      }
    } catch (e) {
      debugPrint('Error sending KOT to kitchen: $e');
    }
    return null;
  }

  Future<Map<String, dynamic>?> createCustomer({
    required String businessType,
    required Map<String, dynamic> payload,
  }) async {
    final reqHeaders = await _authHeaders(businessType);

    try {
      final uri = Uri.parse('$_baseUrl/v1/customers');
      final resp = await http.post(
        uri,
        headers: reqHeaders,
        body: jsonEncode(payload),
      ).timeout(const Duration(seconds: 10));
      _checkBlockedResponse(resp);

      if (resp.statusCode == 200 || resp.statusCode == 201) {
        final data = jsonDecode(resp.body);
        if (data is Map && data['data'] is Map) {
          return Map<String, dynamic>.from(data['data']);
        } else if (data is Map) {
          return Map<String, dynamic>.from(data);
        }
        return null;
      } else {
        String errorMsg = 'Failed to create customer (Status ${resp.statusCode})';
        try {
          final err = jsonDecode(resp.body);
          if (err is Map) {
            final msg = err['error'] ?? err['detail'] ?? err['message'];
            if (msg != null && msg.toString().isNotEmpty) {
              errorMsg = msg.toString();
            }
          }
        } catch (_) {}
        throw Exception(errorMsg);
      }
    } catch (e) {
      debugPrint('Error creating customer in backend: $e');
      rethrow;
    }
  }

  // ── CONFIRM / SUBMIT POS SALE ─────────────────────────────────────────────
  Future<Map<String, dynamic>> confirmSale({
    required Map<String, dynamic> payload,
    required String businessType,
  }) async {
    final reqHeaders = await _authHeaders(businessType);

    try {
      final uri = Uri.parse('$_baseUrl/v1/pos/confirm');
      final resp = await http
          .post(
            uri,
            headers: reqHeaders,
            body: jsonEncode(payload),
          )
          .timeout(const Duration(seconds: 10));
      _checkBlockedResponse(resp);

      if (resp.statusCode == 200 || resp.statusCode == 201) {
        final resData = jsonDecode(resp.body);
        if (resData is Map && resData['data'] is Map) {
          return resData['data'] as Map<String, dynamic>;
        } else if (resData is Map) {
          return resData as Map<String, dynamic>;
        }
      }

      String errMsg = 'Failed to confirm sale';
      try {
        final err = jsonDecode(resp.body);
        errMsg = err['error'] ?? err['detail'] ?? err['message'] ?? errMsg;
      } catch (_) {}
      throw Exception(errMsg);
    } catch (e) {
      debugPrint('Error confirming sale in backend: $e');
      rethrow;
    }
  }

  // ── ACTIVE POS CART SYNC (Shared between Web System & Mobile App) ─────────
  Future<Map<String, dynamic>?> fetchActiveCart({
    required String businessType,
    String channel = 'wholesale',
  }) async {
    if (!isAuthenticated) return null;
    final reqHeaders = await _authHeaders(businessType);

    try {
      final uri = Uri.parse('$_baseUrl/v1/pos/live-cart');
      final resp = await http.get(uri, headers: reqHeaders).timeout(const Duration(seconds: 5));
      _checkBlockedResponse(resp);
      if (resp.statusCode == 200) {
        final resData = jsonDecode(resp.body);
        if (resData is Map && resData['data'] is Map) {
          return resData['data'] as Map<String, dynamic>;
        }
      }
    } catch (e) {
      debugPrint('Error fetching active cart from backend: $e');
    }
    return null;
  }

  Future<void> saveActiveCart({
    required String businessType,
    required Map<String, dynamic> payload,
  }) async {
    if (!isAuthenticated) return;
    final reqHeaders = await _authHeaders(businessType);

    try {
      final uri = Uri.parse('$_baseUrl/v1/pos/live-cart');
      final resp = await http.post(
        uri,
        headers: reqHeaders,
        body: jsonEncode(payload),
      ).timeout(const Duration(seconds: 5));
      _checkBlockedResponse(resp);
    } catch (e) {
      debugPrint('Error saving active cart to backend: $e');
    }
  }

  Future<Map<String, String>> _authHeaders(String businessType) async {
    final tenantIdToSend = resolveTenantId(businessType);

    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-Client-App': clientAppHeader,
    };
    if (tenantIdToSend != null && tenantIdToSend.isNotEmpty) {
      headers['X-Tenant-ID'] = tenantIdToSend;
    }
    if (_authToken != null && _authToken!.isNotEmpty) {
      headers['Authorization'] = 'Bearer $_authToken';
    }
    return headers;
  }

  List<Map<String, dynamic>> _extractList(dynamic decoded) {
    List raw = [];
    if (decoded is Map && decoded['data'] is List) {
      raw = decoded['data'] as List;
    } else if (decoded is Map &&
        decoded['data'] is Map &&
        decoded['data']['data'] is List) {
      raw = decoded['data']['data'] as List;
    } else if (decoded is List) {
      raw = decoded;
    }
    return raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
  }

  // ── CATEGORIES ────────────────────────────────────────────────────────────
  Future<List<Map<String, dynamic>>> fetchCategories({
    required String businessType,
  }) async {
    try {
      final headers = await _authHeaders(businessType);
      final cleanBiz = businessType.toUpperCase().trim();
      final uri = Uri.parse('$_baseUrl/v1/categories?businessType=$cleanBiz');
      final resp = await http.get(uri, headers: headers).timeout(const Duration(seconds: 8));
      if (resp.statusCode == 200) {
        final list = _extractList(jsonDecode(resp.body));
        if (list.isNotEmpty) return list;
      }
      // Fallback without businessType filter in case categories don't have businessTypes tagged
      final allUri = Uri.parse('$_baseUrl/v1/categories');
      final allResp = await http.get(allUri, headers: headers).timeout(const Duration(seconds: 8));
      if (allResp.statusCode == 200) {
        return _extractList(jsonDecode(allResp.body));
      }
    } catch (e) {
      debugPrint('Error fetching categories: $e');
    }
    return [];
  }

  // ── RESTAURANT TABLES ─────────────────────────────────────────────────────
  Future<List<Map<String, dynamic>>> fetchRestaurantTables() async {
    try {
      final headers = await _authHeaders('restaurant');
      final uri = Uri.parse('$_baseUrl/v1/restaurant/tables');
      final resp = await http.get(uri, headers: headers).timeout(const Duration(seconds: 8));
      if (resp.statusCode == 200) {
        return _extractList(jsonDecode(resp.body));
      }
    } catch (e) {
      debugPrint('Error fetching restaurant tables: $e');
    }
    return [];
  }

  Future<bool> updateRestaurantTableStatus({
    required String tableId,
    required String status,
    String? waiterUserId,
  }) async {
    if (tableId.isEmpty) return false;
    try {
      final headers = await _authHeaders('restaurant');
      final uri = Uri.parse('$_baseUrl/v1/restaurant/tables/$tableId/status');
      final body = <String, dynamic>{'status': status};
      if (waiterUserId != null && waiterUserId.isNotEmpty) {
        body['waiterUserId'] = waiterUserId;
      }
      final resp = await http
          .patch(uri, headers: headers, body: jsonEncode(body))
          .timeout(const Duration(seconds: 8));
      return resp.statusCode == 200;
    } catch (e) {
      debugPrint('Error updating table status: $e');
      return false;
    }
  }

  // ── STAFF / EMPLOYEES ─────────────────────────────────────────────────────
  Future<List<Map<String, dynamic>>> fetchEmployees({
    String businessType = 'restaurant',
    int limit = 50,
  }) async {
    try {
      final headers = await _authHeaders(businessType);
      final uri = Uri.parse('$_baseUrl/v1/hrm/employees?limit=$limit');
      final resp = await http.get(uri, headers: headers).timeout(const Duration(seconds: 8));
      if (resp.statusCode == 200) {
        return _extractList(jsonDecode(resp.body));
      }
    } catch (e) {
      debugPrint('Error fetching employees: $e');
    }
    return [];
  }

  // ── QUOTATIONS ────────────────────────────────────────────────────────────
  Future<List<Map<String, dynamic>>> fetchQuotations({
    String businessType = 'wholesaler',
  }) async {
    try {
      final headers = await _authHeaders(businessType);
      final uri = Uri.parse('$_baseUrl/v1/sales/quotations?limit=20');
      final resp = await http.get(uri, headers: headers).timeout(const Duration(seconds: 8));
      if (resp.statusCode == 200) {
        return _extractList(jsonDecode(resp.body));
      }
    } catch (e) {
      debugPrint('Error fetching quotations: $e');
    }
    return [];
  }

  Future<Map<String, dynamic>?> createQuotation({
    required List<Map<String, dynamic>> items,
    String? customerId,
    String? note,
    String businessType = 'wholesaler',
  }) async {
    try {
      final headers = await _authHeaders(businessType);
      final uri = Uri.parse('$_baseUrl/v1/sales/quotations');
      final resp = await http.post(
        uri,
        headers: headers,
        body: jsonEncode({
          'items': items,
          if (customerId != null && customerId.isNotEmpty) 'customerId': customerId,
          if (note != null && note.isNotEmpty) 'note': note,
        }),
      ).timeout(const Duration(seconds: 10));
      if (resp.statusCode == 200 || resp.statusCode == 201) {
        final body = jsonDecode(resp.body);
        if (body is Map<String, dynamic>) {
          return (body['data'] is Map<String, dynamic>) ? body['data'] as Map<String, dynamic> : body;
        }
      }
    } catch (e) {
      debugPrint('Error creating quotation: $e');
    }
    return null;
  }

  // ── WAREHOUSES & STOCK TRANSFERS ──────────────────────────────────────────
  Future<List<Map<String, dynamic>>> fetchWarehouses({
    String businessType = 'wholesaler',
  }) async {
    try {
      final headers = await _authHeaders(businessType);
      final uri = Uri.parse('$_baseUrl/v1/warehouses');
      final resp = await http.get(uri, headers: headers).timeout(const Duration(seconds: 8));
      if (resp.statusCode == 200) {
        return _extractList(jsonDecode(resp.body));
      }
    } catch (e) {
      debugPrint('Error fetching warehouses: $e');
    }
    return [];
  }

  Future<List<Map<String, dynamic>>> fetchStockTransfers({
    String businessType = 'wholesaler',
  }) async {
    try {
      final headers = await _authHeaders(businessType);
      final uri = Uri.parse('$_baseUrl/v1/inventory/transfers');
      final resp = await http.get(uri, headers: headers).timeout(const Duration(seconds: 8));
      if (resp.statusCode == 200) {
        return _extractList(jsonDecode(resp.body));
      }
    } catch (e) {
      debugPrint('Error fetching stock transfers: $e');
    }
    return [];
  }

  Future<Map<String, dynamic>?> createStockTransfer({
    required String fromWarehouseId,
    required String toWarehouseId,
    required List<Map<String, dynamic>> items,
    String? note,
    String businessType = 'wholesaler',
  }) async {
    try {
      final headers = await _authHeaders(businessType);
      final uri = Uri.parse('$_baseUrl/v1/inventory/transfers');
      final resp = await http.post(
        uri,
        headers: headers,
        body: jsonEncode({
          'fromWarehouseId': fromWarehouseId,
          'toWarehouseId': toWarehouseId,
          'items': items,
          if (note != null && note.isNotEmpty) 'note': note,
        }),
      ).timeout(const Duration(seconds: 10));
      if (resp.statusCode == 200 || resp.statusCode == 201) {
        final body = jsonDecode(resp.body);
        if (body is Map<String, dynamic>) {
          return (body['data'] is Map<String, dynamic>) ? body['data'] as Map<String, dynamic> : body;
        }
      }
    } catch (e) {
      debugPrint('Error creating stock transfer: $e');
    }
    return null;
  }

  // ── RETURNS ───────────────────────────────────────────────────────────────
  Future<List<Map<String, dynamic>>> fetchReturns({
    String businessType = 'wholesaler',
  }) async {
    try {
      final headers = await _authHeaders(businessType);
      final uri = Uri.parse('$_baseUrl/v1/returns?limit=20');
      final resp = await http.get(uri, headers: headers).timeout(const Duration(seconds: 8));
      if (resp.statusCode == 200) {
        return _extractList(jsonDecode(resp.body));
      }
    } catch (e) {
      debugPrint('Error fetching returns: $e');
    }
    return [];
  }

  Future<Map<String, dynamic>?> createReturn({
    required String saleId,
    String returnType = 'REFUND',
    String? returnReason,
    String refundMethod = 'CASH',
    String businessType = 'wholesaler',
  }) async {
    try {
      final headers = await _authHeaders(businessType);
      final uri = Uri.parse('$_baseUrl/v1/returns');
      final resp = await http.post(
        uri,
        headers: headers,
        body: jsonEncode({
          'saleId': saleId,
          'returnType': returnType,
          if (returnReason != null && returnReason.isNotEmpty) 'returnReason': returnReason,
          'refundMethod': refundMethod,
        }),
      ).timeout(const Duration(seconds: 10));
      if (resp.statusCode == 200 || resp.statusCode == 201) {
        final body = jsonDecode(resp.body);
        if (body is Map<String, dynamic>) {
          return (body['data'] is Map<String, dynamic>) ? body['data'] as Map<String, dynamic> : body;
        }
      }
    } catch (e) {
      debugPrint('Error creating return: $e');
    }
    return null;
  }

  // ── EXPENSES ──────────────────────────────────────────────────────────────
  Future<Map<String, dynamic>?> createExpense({
    required String title,
    required double amount,
    String paymentMethod = 'CASH',
    String? note,
    String businessType = 'wholesaler',
  }) async {
    try {
      final headers = await _authHeaders(businessType);
      final uri = Uri.parse('$_baseUrl/v1/expenses');
      final resp = await http.post(
        uri,
        headers: headers,
        body: jsonEncode({
          'title': title,
          'amount': amount,
          'paymentMethod': paymentMethod,
          if (note != null && note.isNotEmpty) 'note': note,
        }),
      ).timeout(const Duration(seconds: 10));
      if (resp.statusCode == 200 || resp.statusCode == 201) {
        final body = jsonDecode(resp.body);
        if (body is Map<String, dynamic>) {
          return (body['data'] is Map<String, dynamic>) ? body['data'] as Map<String, dynamic> : body;
        }
      }
    } catch (e) {
      debugPrint('Error creating expense: $e');
    }
    return null;
  }
}

