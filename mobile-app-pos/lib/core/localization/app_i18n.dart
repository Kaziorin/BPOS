import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../providers/app_provider.dart';

/// Metadata for each supported language (mirrors web's `SUPPORTED_LOCALES` in `frontend/src/lib/i18n.tsx`).
///
/// To add a new international language later (e.g. Arabic, Hindi, Urdu, Spanish):
/// 1. Add `assets/locales/<code>.json` (copy `en.json` and translate values).
/// 2. Add one `SupportedLocale(...)` entry to `AppLocales.supported` below (set `rtl: true` for Arabic/Urdu).
class SupportedLocale {
  final String code;
  final String shortLabel;
  final String nativeName;
  final String flag;
  final bool rtl;

  const SupportedLocale({
    required this.code,
    required this.shortLabel,
    required this.nativeName,
    required this.flag,
    this.rtl = false,
  });

  Locale toFlutterLocale() => Locale(code);
}

class AppLocales {
  AppLocales._();

  static const String defaultCode = 'en';

  static const List<SupportedLocale> supported = [
    SupportedLocale(
      code: 'en',
      shortLabel: 'EN',
      nativeName: 'English',
      flag: '🇬🇧',
      rtl: false,
    ),
    SupportedLocale(
      code: 'bn',
      shortLabel: 'বাংলা',
      nativeName: 'বাংলা',
      flag: '🇧🇩',
      rtl: false,
    ),
    // Future international languages — add assets/locales/<code>.json and uncomment:
    // SupportedLocale(
    //   code: 'ar',
    //   shortLabel: 'العربية',
    //   nativeName: 'العربية',
    //   flag: '🇸🇦',
    //   rtl: true,
    // ),
    // SupportedLocale(
    //   code: 'hi',
    //   shortLabel: 'हिन्दी',
    //   nativeName: 'हिन्दी',
    //   flag: '🇮🇳',
    //   rtl: false,
    // ),
  ];

  static List<Locale> get flutterLocales =>
      supported.map((l) => l.toFlutterLocale()).toList(growable: false);

  static bool isSupported(String? code) {
    if (code == null || code.isEmpty) return false;
    return supported.any((l) => l.code == code);
  }

  static SupportedLocale byCode(String? code) {
    return supported.firstWhere(
      (l) => l.code == code,
      orElse: () => supported.first,
    );
  }

  static bool isRtl(String? code) => byCode(code).rtl;

  static TextDirection textDirection(String? code) =>
      isRtl(code) ? TextDirection.rtl : TextDirection.ltr;

  static String nextCode(String currentCode) {
    final idx = supported.indexWhere((l) => l.code == currentCode);
    if (idx == -1) return defaultCode;
    return supported[(idx + 1) % supported.length].code;
  }
}

/// JSON-backed i18n engine mirroring web's `frontend/src/lib/i18n.tsx`:
/// - Loads `assets/locales/<code>.json` for every entry in `AppLocales.supported`.
/// - Supports nested dot keys (`t('order.total_payable')`) AND flat keys (`t('total_payable')`).
/// - Supports `{param}` interpolation (`t('greeting', params: {'name': 'Rahim'})`).
/// - Supports phrase lookup (`tPhrase('Select Language')`) with automatic English fallback.
class AppI18n {
  AppI18n._();
  static final AppI18n instance = AppI18n._();

  final Map<String, Map<String, dynamic>> _dictionaries = {};
  final Map<String, Map<String, String>> _flatKeys = {};
  final Map<String, Map<String, String>> _phraseMaps = {};
  bool _initialized = false;

  bool get isInitialized => _initialized;

  Future<void> init({AssetBundle? bundle}) async {
    final loader = bundle ?? rootBundle;
    for (final loc in AppLocales.supported) {
      await _loadLocaleFile(loc.code, loader);
    }
    _initialized = true;
  }

  Future<void> _loadLocaleFile(String code, AssetBundle loader) async {
    try {
      final raw = await loader.loadString('assets/locales/$code.json');
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) {
        _dictionaries[code] = decoded;
        _flatKeys[code] = _buildFlatIndex(decoded);
        _phraseMaps[code] = _buildPhraseMap(decoded);
      }
    } catch (e) {
      debugPrint('AppI18n: Failed to load assets/locales/$code.json: $e');
      _dictionaries.putIfAbsent(code, () => {});
      _flatKeys.putIfAbsent(code, () => {});
      _phraseMaps.putIfAbsent(code, () => {});
    }
  }

  Map<String, String> _buildFlatIndex(Map<String, dynamic> dict) {
    final flat = <String, String>{};
    void walk(Map<String, dynamic> node, String prefix) {
      node.forEach((key, value) {
        if (prefix.isEmpty && key == 'phrases') return;
        final path = prefix.isEmpty ? key : '$prefix.$key';
        if (value is String) {
          flat[path] = value;
          // Also index leaf key for seamless compatibility with flat keys
          flat.putIfAbsent(key, () => value);
        } else if (value is Map<String, dynamic>) {
          walk(value, path);
        }
      });
    }

    walk(dict, '');
    return flat;
  }

  Map<String, String> _buildPhraseMap(Map<String, dynamic> dict) {
    final map = <String, String>{};
    final phrases = dict['phrases'];
    if (phrases is Map<String, dynamic>) {
      phrases.forEach((k, v) {
        if (v is String && k.trim().isNotEmpty && v.trim().isNotEmpty) {
          map[_normalizePhrase(k)] = v;
        }
      });
    }
    return map;
  }

  String _normalizePhrase(String input) =>
      input.trim().toLowerCase().replaceAll(RegExp(r'\s+'), ' ');

  String? _lookupDotKey(Map<String, dynamic>? dict, String key) {
    if (dict == null || key.isEmpty) return null;
    final parts = key.split('.');
    dynamic cur = dict;
    for (final part in parts) {
      if (cur is Map<String, dynamic> && cur.containsKey(part)) {
        cur = cur[part];
      } else {
        return null;
      }
    }
    return cur is String ? cur : null;
  }

  String? _lookupInLocale(String code, String key) {
    final dotHit = _lookupDotKey(_dictionaries[code], key);
    if (dotHit != null) return dotHit;
    return _flatKeys[code]?[key];
  }

  String _interpolate(String text, Map<String, Object?>? params) {
    if (params == null || params.isEmpty) return text;
    return text.replaceAllMapped(RegExp(r'\{(\w+)\}'), (match) {
      final k = match.group(1);
      if (k != null && params.containsKey(k)) {
        return '${params[k] ?? ''}';
      }
      return match.group(0) ?? '';
    });
  }

  /// Translate by dot-key (`order.subtotal`) or flat key (`subtotal`),
  /// with automatic fallback to English (`en.json`), then [fallback], then [key].
  String t(
    String key, {
    String locale = AppLocales.defaultCode,
    String? fallback,
    Map<String, Object?>? params,
  }) {
    final resolved =
        _lookupInLocale(locale, key) ??
        _lookupInLocale(AppLocales.defaultCode, key) ??
        fallback ??
        key;
    return _interpolate(resolved, params);
  }

  /// Translate an English UI phrase via the active locale JSON's `phrases` object.
  String tPhrase(String raw, {String locale = AppLocales.defaultCode}) {
    if (locale == AppLocales.defaultCode || raw.trim().isEmpty) return raw;
    final hit = _phraseMaps[locale]?[_normalizePhrase(raw)];
    return hit ?? raw;
  }
}

/// Ergonomic `BuildContext` extension mirroring web's `useI18n()`.
extension AppI18nContext on BuildContext {
  String get locale => watch<AppProvider>().locale;
  bool get isRtl => watch<AppProvider>().isRtl;

  String t(
    String key, {
    String? fallback,
    Map<String, Object?>? params,
    bool listen = true,
  }) {
    final code = listen
        ? watch<AppProvider>().locale
        : read<AppProvider>().locale;
    return AppI18n.instance.t(
      key,
      locale: code,
      fallback: fallback,
      params: params,
    );
  }

  String tPhrase(String raw, {bool listen = true}) {
    final code = listen
        ? watch<AppProvider>().locale
        : read<AppProvider>().locale;
    return AppI18n.instance.tPhrase(raw, locale: code);
  }
}
