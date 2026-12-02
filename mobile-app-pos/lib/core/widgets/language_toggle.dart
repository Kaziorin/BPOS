import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../localization/app_i18n.dart';
import '../providers/app_provider.dart';

/// Reusable international language switcher mirroring web's `<LanguageToggle />`.
/// Automatically lists every language registered in `AppLocales.supported`
/// (with native label, language code pill, RTL badge when applicable, and active checkmark).
class LanguageToggle extends StatelessWidget {
  final bool onDarkBackground;
  final bool compact;

  const LanguageToggle({
    super.key,
    this.onDarkBackground = false,
    this.compact = false,
  });

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final current = app.currentLocaleInfo;

    final fg = onDarkBackground
        ? Colors.white
        : theme.colorScheme.onSurface.withValues(alpha: 0.85);
    final bg = onDarkBackground
        ? Colors.white.withValues(alpha: 0.14)
        : (isDark
              ? Colors.white.withValues(alpha: 0.08)
              : theme.colorScheme.onSurface.withValues(alpha: 0.06));
    final border = onDarkBackground
        ? Colors.white.withValues(alpha: 0.22)
        : theme.colorScheme.onSurface.withValues(alpha: 0.12);

    return PopupMenuButton<String>(
      tooltip: app.t('settings.language', fallback: 'Language'),
      initialValue: app.locale,
      onSelected: (code) => app.setLocale(code),
      offset: const Offset(0, 40),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      itemBuilder: (ctx) {
        final primary = Theme.of(ctx).colorScheme.primary;
        return AppLocales.supported.map((item) {
          final active = item.code == app.locale;
          return PopupMenuItem<String>(
            value: item.code,
            height: 44,
            child: Row(
              children: [
                Container(
                  width: 30,
                  height: 22,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: active
                        ? primary
                        : Theme.of(ctx)
                            .colorScheme
                            .onSurface
                            .withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    item.code.toUpperCase(),
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      color: active
                          ? Colors.white
                          : Theme.of(ctx)
                              .colorScheme
                              .onSurface
                              .withValues(alpha: 0.75),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    item.nativeName,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: active ? FontWeight.w700 : FontWeight.w500,
                      color: active ? primary : null,
                    ),
                  ),
                ),
                if (item.rtl)
                  Container(
                    margin: const EdgeInsets.only(right: 6),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 5,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.amber.withValues(alpha: 0.18),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: const Text(
                      'RTL',
                      style: TextStyle(
                        fontSize: 9,
                        fontWeight: FontWeight.w800,
                        color: Colors.amber,
                      ),
                    ),
                  ),
                if (active)
                  Icon(Icons.check_rounded, size: 17, color: primary),
              ],
            ),
          );
        }).toList();
      },
      child: Container(
        padding: EdgeInsets.symmetric(
          horizontal: compact ? 8 : 10,
          vertical: compact ? 5 : 6,
        ),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: border),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.language_rounded, size: compact ? 14 : 15, color: fg),
            const SizedBox(width: 5),
            Text(
              current.shortLabel,
              style: TextStyle(
                fontSize: compact ? 11 : 12,
                fontWeight: FontWeight.w800,
                color: fg,
              ),
            ),
            const SizedBox(width: 2),
            Icon(
              Icons.keyboard_arrow_down_rounded,
              size: compact ? 14 : 16,
              color: fg.withValues(alpha: 0.8),
            ),
          ],
        ),
      ),
    );
  }
}

/// Dynamic settings selector displaying all registered `AppLocales.supported` languages.
class LanguageSelectorWrap extends StatelessWidget {
  final bool isDark;

  const LanguageSelectorWrap({super.key, required this.isDark});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final primary = Theme.of(context).colorScheme.primary;

    return Wrap(
      spacing: 10,
      runSpacing: 10,
      children: AppLocales.supported.map((item) {
        final selected = app.locale == item.code;
        return InkWell(
          onTap: () => app.setLocale(item.code),
          borderRadius: BorderRadius.circular(12),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: selected
                  ? primary.withValues(alpha: 0.12)
                  : (isDark
                        ? Colors.white.withValues(alpha: 0.05)
                        : Colors.black.withValues(alpha: 0.04)),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: selected
                    ? primary
                    : (isDark
                          ? Colors.white.withValues(alpha: 0.12)
                          : Colors.black.withValues(alpha: 0.1)),
                width: selected ? 1.5 : 1,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(item.flag, style: const TextStyle(fontSize: 16)),
                const SizedBox(width: 8),
                Text(
                  item.nativeName,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                    color: selected
                        ? primary
                        : (isDark ? Colors.white : Colors.black87),
                  ),
                ),
                if (item.rtl) ...[
                  const SizedBox(width: 6),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 5,
                      vertical: 1.5,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.amber.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: const Text(
                      'RTL',
                      style: TextStyle(
                        fontSize: 9,
                        fontWeight: FontWeight.w800,
                        color: Colors.amber,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        );
      }).toList(),
    );
  }
}
