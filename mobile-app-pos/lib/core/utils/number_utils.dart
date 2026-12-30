import '../localization/app_strings.dart';

class NumberUtils {
  NumberUtils._();

  static const Map<String, String> _bnNumbers = {
    '0': '০',
    '1': '১',
    '2': '২',
    '3': '৩',
    '4': '৪',
    '5': '৫',
    '6': '৬',
    '7': '৭',
    '8': '৮',
    '9': '৯',
    '.': '.',
    ',': ',',
  };

  /// Converts English numbers in a string to Bengali numbers if locale is 'bn'.
  static String toLocalized(dynamic input, String locale) {
    String text = input.toString();
    if (locale != 'bn') return text;

    StringBuffer buffer = StringBuffer();
    for (int i = 0; i < text.length; i++) {
      String char = text[i];
      buffer.write(_bnNumbers[char] ?? char);
    }
    return buffer.toString();
  }

  /// Formats a number with Bengali numerals if locale is 'bn'.
  static String formatNumber(num input, String locale) {
    final text = input is int
        ? input.toString()
        : input.toStringAsFixed(input.truncateToDouble() == input ? 0 : 2);
    return toLocalized(text, locale);
  }

  /// Formats an amount using the active currency symbol, decimals (e.g. 0 for JPY, 2 for BDT),
  /// and localized numerals.
  static String formatCurrency(num amount, String locale, {String? currencyCode}) {
    final decimals = AppStrings.decimalsFor(currencyCode);
    final sym = AppStrings.symbolFor(currencyCode);
    final String text;
    if (decimals == 0) {
      text = amount.round().toString();
    } else if (amount is int || amount.truncateToDouble() == amount) {
      text = amount.toInt().toString();
    } else {
      text = amount.toStringAsFixed(decimals);
    }
    return '$sym ${toLocalized(text, locale)}';
  }
}
