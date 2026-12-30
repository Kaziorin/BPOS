import 'app_i18n.dart';

/// JSON-backed localization facade (loads from `assets/locales/en.json`, `bn.json`, etc.).
/// Keeps 100% compatibility with existing `AppStrings.get('key', locale)` calls
/// while also supporting dot-keys (`order.subtotal`) and `{param}` interpolation.
class AppStrings {
  AppStrings._();

  /// BDT currency symbol used throughout the app.
  static const String currency = '৳';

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
