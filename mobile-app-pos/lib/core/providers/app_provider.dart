import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../localization/app_i18n.dart';
import '../localization/app_strings.dart';
import '../models/auth_user.dart';
import '../services/api_service.dart';

/// Manages global app state: Theme, Locale, and Authentication/Active Business.
/// Persists auth session, selected business, theme, and locale across browser refresh and hot restart.
class AppProvider extends ChangeNotifier {
  static const _kUserKey = 'bpos_saved_user';
  static const _kBusinessKey = 'bpos_selected_business';
  static const _kDarkModeKey = 'bpos_is_dark_mode';
  static const _kLocaleKey = 'bpos_locale';
  static const _kCurrencyKey = 'bpos_currency_code';
  static const _kServerUrlKey = 'bpos_server_url';

  bool _isDarkMode = false;
  String _locale = AppLocales.defaultCode;
  String _currencyCode = 'BDT';

  AuthUser? _currentUser;
  String? _selectedBusiness;
  bool _isInitialized = false;
  bool _isRefreshingSession = false;

  bool get isDarkMode => _isDarkMode;
  String get locale => _locale;
  SupportedLocale get currentLocaleInfo => AppLocales.byCode(_locale);
  String get intlLocale => currentLocaleInfo.intlLocale;
  String get currencyCode => _currencyCode;
  String get currencySymbol => AppStrings.symbolFor(_currencyCode);
  bool get isRtl => AppLocales.isRtl(_locale);
  TextDirection get textDirection => AppLocales.textDirection(_locale);

  String t(
    String key, {
    String? fallback,
    Map<String, Object?>? params,
  }) =>
      AppI18n.instance.t(
        key,
        locale: _locale,
        fallback: fallback,
        params: params,
      );

  AuthUser? get currentUser => _currentUser;
  bool get isAuthenticated => _currentUser != null;
  bool get hasMobileAccess => _currentUser?.hasMobileAccess ?? false;
  bool get isInitialized => _isInitialized;
  bool get isRefreshingSession => _isRefreshingSession;

  String? get selectedBusiness => _selectedBusiness;

  /// The active business to show in POS/Orders.
  String get activeBusiness =>
      _selectedBusiness ??
      (_currentUser?.primaryBusiness ?? 'restaurant');

  Future<void> init() async {
    ApiService.instance.onAccessBlocked = _handleAccessBlocked;
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedUrl = prefs.getString(_kServerUrlKey);
      if (savedUrl != null && savedUrl.trim().isNotEmpty) {
        ApiService.instance.setBaseUrl(savedUrl.trim());
      }
      _isDarkMode = prefs.getBool(_kDarkModeKey) ?? false;
      final savedLocale = prefs.getString(_kLocaleKey);
      _locale = AppLocales.isSupported(savedLocale)
          ? savedLocale!
          : AppLocales.defaultCode;
      AppI18n.instance.setActiveLocale(_locale);
      final savedCurrency = prefs.getString(_kCurrencyKey);
      if (savedCurrency != null && savedCurrency.trim().isNotEmpty) {
        _currencyCode = savedCurrency.trim().toUpperCase();
        AppStrings.setCurrencyCode(_currencyCode);
      }
      _selectedBusiness = prefs.getString(_kBusinessKey);

      final userJsonStr = prefs.getString(_kUserKey);
      if (userJsonStr != null && userJsonStr.isNotEmpty) {
        final decoded = jsonDecode(userJsonStr);
        if (decoded is Map<String, dynamic>) {
          _currentUser = AuthUser.fromJson(decoded);
          if (_currentUser != null) {
            ApiService.instance.setAuth(
              _currentUser!.token,
              _currentUser!.tenantId,
              isSuperAdmin: _currentUser!.isSuperAdmin,
            );
            await refreshSession(silent: true);
          }
        }
      }
    } catch (e) {
      debugPrint('Error loading saved auth state: $e');
    } finally {
      _isInitialized = true;
      notifyListeners();
    }
  }

  void _handleAccessBlocked(String reason, String? code) {
    final user = _currentUser;
    if (user == null || user.isSuperAdmin) return;
    if (!user.hasMobileAccess && user.mobileBlockReason == reason) return;
    _currentUser = user.copyWith(
      hasMobileAccess: false,
      mobileBlockCode: code ?? 'MOBILE_ACCESS_DENIED',
      mobileBlockReason: reason,
    );
    notifyListeners();
    _saveToPrefs();
  }

  Future<bool> refreshSession({bool silent = false}) async {
    if (_currentUser == null) return false;
    if (!silent) {
      _isRefreshingSession = true;
      notifyListeners();
    }
    try {
      final freshUser = await ApiService.instance.fetchMe();
      _currentUser = freshUser;
      if (freshUser.currencyCode.isNotEmpty) {
        _currencyCode = freshUser.currencyCode;
        AppStrings.setCurrencyCode(_currencyCode);
      }
      if (freshUser.isSingleBusiness) {
        _selectedBusiness = freshUser.businessTypes.first;
      } else if (_selectedBusiness != null &&
          !freshUser.businessTypes.contains(_selectedBusiness)) {
        _selectedBusiness = null;
      }
      await _saveToPrefs();
      return freshUser.hasMobileAccess;
    } on ApiHttpException catch (e) {
      if (e.statusCode == 401) {
        logout();
      } else if (e.statusCode == 403 && _currentUser != null) {
        _currentUser = _currentUser!.copyWith(
          hasMobileAccess: false,
          mobileBlockCode: e.code ?? 'MOBILE_ACCESS_DENIED',
          mobileBlockReason: e.message,
        );
        await _saveToPrefs();
      }
      return false;
    } catch (e) {
      debugPrint('Session refresh skipped (offline or unreachable): $e');
      return _currentUser?.hasMobileAccess ?? false;
    } finally {
      _isRefreshingSession = false;
      if (!silent) notifyListeners();
    }
  }

  Future<void> setServerUrl(String url) async {
    final clean = url.trim().replaceAll(RegExp(r'/+$'), '');
    if (clean.isEmpty) return;
    ApiService.instance.setBaseUrl(clean);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_kServerUrlKey, clean);
    } catch (e) {
      debugPrint('Error saving server URL: $e');
    }
    notifyListeners();
  }

  void toggleTheme() {
    _isDarkMode = !_isDarkMode;
    notifyListeners();
    _saveToPrefs();
  }

  void setLocale(String locale) {
    if (!AppLocales.isSupported(locale) || _locale == locale) return;
    _locale = locale;
    AppI18n.instance.setActiveLocale(_locale);
    notifyListeners();
    _saveToPrefs();
  }

  void setCurrency(String code) {
    final norm = code.trim().toUpperCase();
    if (norm.isEmpty || _currencyCode == norm) return;
    _currencyCode = norm;
    AppStrings.setCurrencyCode(_currencyCode);
    notifyListeners();
    _saveToPrefs();
  }

  void toggleLocale() {
    setLocale(AppLocales.nextCode(_locale));
  }

  void login(AuthUser user) {
    _currentUser = user;
    if (user.currencyCode.isNotEmpty) {
      _currencyCode = user.currencyCode;
      AppStrings.setCurrencyCode(_currencyCode);
    }
    if (user.isSingleBusiness) {
      _selectedBusiness = user.businessTypes.first;
    } else {
      _selectedBusiness = null;
    }
    ApiService.instance.onAccessBlocked = _handleAccessBlocked;
    ApiService.instance.setAuth(
      user.token,
      user.tenantId,
      isSuperAdmin: user.isSuperAdmin,
    );
    notifyListeners();
    _saveToPrefs();
  }

  void selectBusiness(String business) {
    _selectedBusiness = business.toLowerCase().trim();
    notifyListeners();
    _saveToPrefs();
  }

  void clearSelectedBusiness() {
    _selectedBusiness = null;
    notifyListeners();
    _saveToPrefs();
  }

  void logout() {
    _currentUser = null;
    _selectedBusiness = null;
    ApiService.instance.clearAuth();
    notifyListeners();
    _clearPrefs();
  }

  Future<void> _saveToPrefs() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      if (_currentUser != null) {
        await prefs.setString(_kUserKey, jsonEncode(_currentUser!.toJson()));
      } else {
        await prefs.remove(_kUserKey);
      }
      if (_selectedBusiness != null && _selectedBusiness!.isNotEmpty) {
        await prefs.setString(_kBusinessKey, _selectedBusiness!);
      } else {
        await prefs.remove(_kBusinessKey);
      }
      await prefs.setBool(_kDarkModeKey, _isDarkMode);
      await prefs.setString(_kLocaleKey, _locale);
      await prefs.setString(_kCurrencyKey, _currencyCode);
    } catch (e) {
      debugPrint('Error saving to prefs: $e');
    }
  }

  Future<void> _clearPrefs() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_kUserKey);
      await prefs.remove(_kBusinessKey);
    } catch (e) {
      debugPrint('Error clearing prefs: $e');
    }
  }
}
