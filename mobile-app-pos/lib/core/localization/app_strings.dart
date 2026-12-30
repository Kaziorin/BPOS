import 'app_i18n.dart';

/// JSON-backed localization & currency facade (loads from `assets/locales/<code>.json`).
/// Keeps 100% compatibility with existing `AppStrings.get('key', locale)` and
/// `AppStrings.currency` calls while supporting dynamic multi-currency (BDT, JPY, USD, etc.).
class AppStrings {
  AppStrings._();

  static const Map<String, String> currencySymbols = {
    'BDT': '৳',
    'USD': '\$',
    'EUR': '€',
    'GBP': '£',
    'INR': '₹',
    'JPY': '¥',
    'CNY': '¥',
    'KRW': '₩',
    'SAR': '﷼',
    'AED': 'د.إ',
    'QAR': 'QAR',
    'KWD': 'KWD',
    'BHD': 'BHD',
    'OMR': 'OMR',
    'CAD': 'C\$',
    'AUD': 'A\$',
  };

  static const Map<String, int> currencyDecimalMap = {
    'JPY': 0,
    'KRW': 0,
    'VND': 0,
    'KWD': 3,
    'BHD': 3,
    'OMR': 3,
    'JOD': 3,
    'TND': 3,
  };

  static String _currencyCode = 'BDT';

  /// Active ISO currency code (e.g. `'BDT'`, `'JPY'`, `'USD'`).
  static String get currencyCode => _currencyCode;

  /// Active currency symbol (defaults to `'৳'` for BDT, `'¥'` for JPY, `'$'` for USD).
  static String get currency => symbolFor(_currencyCode);

  /// Active currency decimal places (`0` for JPY/KRW, `3` for KWD/BHD/OMR, `2` default).
  static int get currencyDecimals => decimalsFor(_currencyCode);

  static String symbolFor(String? code) {
    final norm = (code ?? _currencyCode).trim().toUpperCase();
    if (norm.isEmpty) return currencySymbols['BDT']!;
    return currencySymbols[norm] ?? norm;
  }

  static int decimalsFor(String? code) {
    final norm = (code ?? _currencyCode).trim().toUpperCase();
    return currencyDecimalMap[norm] ?? 2;
  }

  static void setCurrencyCode(String? code) {
    final norm = (code ?? '').trim().toUpperCase();
    if (norm.isNotEmpty) {
      _currencyCode = norm;
    }
  }

  static String get(
    String key,
    String locale, {
    String? fallback,
    Map<String, Object?>? params,
  }) {
    return AppI18n.instance.t(
      key,
      locale: locale,
      fallback: fallback,
      params: params,
    );
  }

  static String phrase(
    String raw,
    String locale, {
    Map<String, Object?>? params,
  }) {
    return AppI18n.instance.tPhrase(raw, locale: locale, params: params);
  }
}
