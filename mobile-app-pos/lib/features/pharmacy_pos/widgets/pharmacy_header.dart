import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../core/localization/app_i18n.dart';
import '../../../../core/localization/app_strings.dart';
import '../../../../core/providers/app_provider.dart';
import '../../../../core/theme/theme_extensions.dart';
import '../../../../core/utils/fullscreen_helper.dart' as fs;
import '../../../../core/utils/number_utils.dart';
import '../../../../core/widgets/fullscreen_button.dart';
import '../../../../core/widgets/language_toggle.dart';
import '../../../../core/widgets/live_sales_history_dialog.dart';
import '../providers/pharmacy_provider.dart';
import 'dialogs/pharmacy_dialogs.dart';

class PharmacyHeader extends StatelessWidget {
  final bool isMobile;
  final VoidCallback? onOpenCart;

  const PharmacyHeader({super.key, this.isMobile = false, this.onOpenCart});

  static const Color _primaryTeal = Color(0xFF009688);

  void _goHome(BuildContext context) {
    if (Navigator.of(context).canPop()) {
      Navigator.of(context).pop();
    } else {
      Navigator.of(context).maybePop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final buttonBg = _primaryTeal.withValues(alpha: 0.1);
    final appProvider = context.watch<AppProvider>();
    final locale = appProvider.locale;
    final pharmacyProvider = context.watch<PharmacyProvider>();

    if (isMobile) {
      final iconColor = context.isDark
          ? Colors.white
          : const Color(0xFF1E293B);
      return Container(
        height: 60,
        color: context.isDark ? context.cardBg : Colors.white,
        padding: const EdgeInsets.symmetric(horizontal: 10),
        child: Row(
          children: [
            // Clickable Logo -> Home (matching Restaurant POS)
            Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: () => _goHome(context),
                borderRadius: BorderRadius.circular(10),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 4,
                    vertical: 4,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        padding: const EdgeInsets.all(2),
                        decoration: const BoxDecoration(
                          color: _primaryTeal,
                          shape: BoxShape.circle,
                        ),
                        child: Image.asset(
                          'assets/icon/Glossy 3D Shopping Cart Logo.png',
                          fit: BoxFit.contain,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            AppI18n.instance.tPhrase('SalePay Pharmacy'),
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                              color: _primaryTeal,
                              height: 1.1,
                            ),
                          ),
                          Text(
                            AppI18n.instance.tPhrase('POS SYSTEM'),
                            style: TextStyle(
                              fontSize: 9,
                              color: Colors.grey,
                              fontWeight: FontWeight.w600,
                              letterSpacing: 1.1,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),

            const SizedBox(width: 4),

            // Right Action Icons (Search toggle, Scanner, Notifications, 3-dot Menu)
            Expanded(
              child: Align(
                alignment: Alignment.centerRight,
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerRight,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      IconButton(
                        icon: Icon(
                          pharmacyProvider.isMobileSearchOpen
                              ? Icons.close_rounded
                              : Icons.search_rounded,
                          color: pharmacyProvider.isMobileSearchOpen
                              ? _primaryTeal
                              : iconColor,
                          size: 24,
                        ),
                        onPressed: pharmacyProvider.toggleMobileSearch,
                        constraints: const BoxConstraints(
                          minWidth: 38,
                          minHeight: 38,
                        ),
                        padding: EdgeInsets.zero,
                        splashRadius: 22,
                      ),
                      const SizedBox(width: 4),
                      IconButton(
                        icon: Icon(
                          Icons.qr_code_scanner_rounded,
                          color: iconColor,
                          size: 24,
                        ),
                        onPressed: () => showPharmacyBarcodeScanDialog(
                          context,
                          pharmacyProvider,
                        ),
                        constraints: const BoxConstraints(
                          minWidth: 38,
                          minHeight: 38,
                        ),
                        padding: EdgeInsets.zero,
                        splashRadius: 22,
                      ),
                      const SizedBox(width: 4),
                      _NotificationBellButton(
                        iconColor: iconColor,
                        locale: locale,
                        isMobile: true,
                        onTap: () => showPharmacyNotificationDialog(
                          context,
                          pharmacyProvider,
                        ),
                      ),
                      const SizedBox(width: 4),
                      _PharmacyMoreMenu(
                        iconColor: iconColor,
                        locale: locale,
                        isMobile: true,
                        onGoHome: () => _goHome(context),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      );
    }

    return Container(
      height: 64, // Fixed height for alignment
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Row(
        children: [
          // ── BACK BUTTON (Web/Desktop - only shown if can pop) ──
          if (ModalRoute.of(context)?.canPop ?? false) ...[
            Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: () => _goHome(context),
                borderRadius: BorderRadius.circular(8),
                child: Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(
                    color: context.isDark ? context.surfaceBg : Colors.white,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: context.dividerColor),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.04),
                        blurRadius: 4,
                        offset: const Offset(0, 1),
                      ),
                    ],
                  ),
                  child: Icon(
                    Icons.arrow_back_rounded,
                    size: 20,
                    color: context.isDark ? Colors.white : Colors.grey.shade800,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 12),
          ],

          // ── CLICKABLE LOGO ──
          InkWell(
            onTap: () => _goHome(context),
            borderRadius: BorderRadius.circular(10),
            child: Row(
              children: [
                Container(
                  width: 42,
                  height: 42,
                  padding: const EdgeInsets.all(3),
                  decoration: const BoxDecoration(
                    color: _primaryTeal,
                    shape: BoxShape.circle,
                  ),
                  child: Image.asset(
                    'assets/icon/Glossy 3D Shopping Cart Logo.png',
                    fit: BoxFit.contain,
                  ),
                ),
                const SizedBox(width: 10),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      AppI18n.instance.tPhrase('SalePay Pharmacy'),
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                        color: _primaryTeal,
                        height: 1.1,
                      ),
                    ),
                    Text(
                      AppI18n.instance.tPhrase('POS SYSTEM'),
                      style: TextStyle(
                        fontSize: 10,
                        color: Colors.grey.shade600,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 1.1,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          const SizedBox(width: 24),

          // ── SEARCH BAR ──
          Expanded(
            child: Container(
              height: 42,
              padding: const EdgeInsets.symmetric(horizontal: 14.0),
              decoration: BoxDecoration(
                color: context.isDark ? context.scaffoldBg : Colors.white,
                borderRadius: BorderRadius.circular(22.0),
                border: Border.all(
                  color: context.isDark
                      ? context.dividerColor
                      : Colors.grey.withValues(alpha: 0.15),
                ),
                boxShadow: [
                  if (!context.isDark)
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.02),
                      blurRadius: 4,
                      offset: const Offset(0, 2),
                    ),
                ],
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.search_rounded,
                    color: Colors.grey.shade500,
                    size: 20,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      onChanged: (val) =>
                          context.read<PharmacyProvider>().setSearchQuery(val),
                      style: const TextStyle(fontSize: 13),
                      decoration: InputDecoration(
                        hintText: AppStrings.phrase('Search medicine by name, brand or barcode...', locale),
                        hintStyle: TextStyle(
                          color: Colors.grey.shade400,
                          fontSize: 13,
                        ),
                        border: InputBorder.none,
                        isDense: true,
                        contentPadding: EdgeInsets.zero,
                      ),
                    ),
                  ),
                  IconButton(
                    icon: Icon(
                      Icons.qr_code_scanner_rounded,
                      color: Colors.grey.shade500,
                      size: 20,
                    ),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                    onPressed: () => showPharmacyBarcodeScanDialog(
                      context,
                      context.read<PharmacyProvider>(),
                    ),
                  ),
                ],
              ),
            ),
          ),

          const SizedBox(width: 16),

          // ── ACTION BUTTONS ──
          _HeaderActionButton(
            icon: Icons.camera_alt_outlined,
            label: AppI18n.instance.tPhrase('Scan Rx'),
            color: _primaryTeal,
            bgColor: buttonBg,
            onTap: () => showPharmacyScanRxDialog(
              context,
              context.read<PharmacyProvider>(),
            ),
          ),
          const SizedBox(width: 8),
          _HeaderActionButton(
            icon: Icons.qr_code_scanner_rounded,
            label: AppI18n.instance.tPhrase('Scan Barcode'),
            color: _primaryTeal,
            bgColor: buttonBg,
            onTap: () => showPharmacyBarcodeScanDialog(
              context,
              context.read<PharmacyProvider>(),
            ),
          ),
          const SizedBox(width: 8),
          _HeaderActionButton(
            icon: Icons.refresh_rounded,
            label: AppI18n.instance.tPhrase('Quick Refill'),
            color: _primaryTeal,
            bgColor: buttonBg,
            onTap: () => showPharmacyQuickRefillDialog(
              context,
              context.read<PharmacyProvider>(),
            ),
          ),
          const SizedBox(width: 8),
          _HeaderActionButton(
            icon: Icons.add_rounded,
            label: AppI18n.instance.tPhrase('Add Medicine'),
            color: _primaryTeal,
            bgColor: buttonBg,
            onTap: () => showPharmacyAddMedicineDialog(
              context,
              context.read<PharmacyProvider>(),
            ),
          ),
          const SizedBox(width: 8),
          _HeaderActionButton(
            icon: Icons.receipt_long_rounded,
            label: AppI18n.instance.tPhrase('Sales History'),
            color: _primaryTeal,
            bgColor: buttonBg,
            onTap: () =>
                showLiveSalesHistoryDialog(context, businessType: 'pharmacy'),
          ),

          const SizedBox(width: 12),
          const VerticalDivider(width: 1, indent: 15, endIndent: 15),
          const SizedBox(width: 12),

          // ── FULLSCREEN TOGGLE ──
          FullscreenButton(
            iconColor: Colors.grey.shade600,
            iconSize: 22,
            padding: const EdgeInsets.all(8),
            borderRadius: BorderRadius.circular(10),
          ),
          const SizedBox(width: 4),

          // ── LANGUAGE TOGGLE ──
          const LanguageToggle(compact: true),
          const SizedBox(width: 6),

          // ── THEME TOGGLE ──
          IconButton(
            onPressed: () => appProvider.toggleTheme(),
            icon: Icon(
              appProvider.isDarkMode
                  ? Icons.light_mode_rounded
                  : Icons.dark_mode_rounded,
              color: Colors.grey.shade600,
              size: 22,
            ),
            tooltip: appProvider.isDarkMode
                ? AppI18n.instance.tPhrase('Switch to Light Mode')
                : AppI18n.instance.tPhrase('Switch to Dark Mode'),
          ),

          _NotificationBellButton(
            iconColor: Colors.grey.shade600,
            locale: locale,
            isMobile: false,
            onTap: () =>
                showPharmacyNotificationDialog(context, pharmacyProvider),
          ),
          _PharmacyMoreMenu(
            iconColor: Colors.grey.shade600,
            locale: locale,
            isMobile: false,
            onGoHome: () => _goHome(context),
          ),
        ],
      ),
    );
  }
}

class _NotificationBellButton extends StatelessWidget {
  final Color iconColor;
  final String locale;
  final bool isMobile;
  final VoidCallback onTap;

  const _NotificationBellButton({
    required this.iconColor,
    required this.locale,
    required this.isMobile,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return Stack(
      clipBehavior: Clip.none,
      alignment: Alignment.center,
      children: [
        IconButton(
          icon: Icon(
            Icons.notifications_none_rounded,
            color: iconColor,
            size: isMobile ? 24 : 22,
          ),
          onPressed: onTap,
          constraints: isMobile
              ? const BoxConstraints(minWidth: 38, minHeight: 38)
              : const BoxConstraints(minWidth: 44, minHeight: 44),
          padding: isMobile ? EdgeInsets.zero : const EdgeInsets.all(8),
          splashRadius: isMobile ? 22 : 24,
        ),
        Positioned(
          top: isMobile ? 4 : 7,
          right: isMobile ? 4 : 7,
          child: Container(
            padding: const EdgeInsets.all(3),
            decoration: const BoxDecoration(
              color: Colors.red,
              shape: BoxShape.circle,
            ),
            child: Text(
              NumberUtils.toLocalized(3, locale),
              style: const TextStyle(
                color: Colors.white,
                fontSize: 10,
                fontWeight: FontWeight.bold,
                height: 1,
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _PharmacyMoreMenu extends StatelessWidget {
  final Color iconColor;
  final String locale;
  final bool isMobile;
  final VoidCallback onGoHome;

  const _PharmacyMoreMenu({
    required this.iconColor,
    required this.locale,
    required this.isMobile,
    required this.onGoHome,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    const primaryTeal = Color(0xFF009688);
    final textStyle = TextStyle(color: context.textPrimary);

    return PopupMenuButton<String>(
      color: context.cardBg,
      offset: Offset(0, isMobile ? 44 : 52),
      constraints: isMobile
          ? const BoxConstraints(minWidth: 38, minHeight: 38)
          : null,
      padding: isMobile ? EdgeInsets.zero : const EdgeInsets.all(8),
      icon: Icon(Icons.more_vert_rounded, color: iconColor, size: 25),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      onSelected: (val) {
        final pharmacyProvider = context.read<PharmacyProvider>();
        final appProvider = context.read<AppProvider>();

        switch (val) {
          case 'home':
            onGoHome();
          case 'sales_history':
            showLiveSalesHistoryDialog(context, businessType: 'pharmacy');
          case 'toggle_fullscreen':
            fs.toggleFullscreen();
          case 'toggle_theme':
            appProvider.toggleTheme();
          case 'toggle_lang':
            appProvider.toggleLocale();
          case 'scan_rx':
            showPharmacyScanRxDialog(context, pharmacyProvider);
          case 'quick_refill':
            showPharmacyQuickRefillDialog(context, pharmacyProvider);
          case 'add_medicine':
            showPharmacyAddMedicineDialog(context, pharmacyProvider);
          case 'held_bills':
            showPharmacyHeldBillsDialog(context, pharmacyProvider);
          case 'clear_cart':
            pharmacyProvider.clearCart();
        }
      },
      itemBuilder: (context) {
        final appProvider = context.read<AppProvider>();
        final pharmacyProvider = context.read<PharmacyProvider>();
        final heldCount = pharmacyProvider.heldBills.length;

        return [
          PopupMenuItem(
            value: 'home',
            child: Row(
              children: [
                const Icon(Icons.home_rounded, size: 18, color: primaryTeal),
                const SizedBox(width: 8),
                Text(AppStrings.get('nav.home', locale), style: textStyle),
              ],
            ),
          ),
          PopupMenuItem(
            value: 'sales_history',
            child: Row(
              children: [
                const Icon(
                  Icons.receipt_long_rounded,
                  size: 18,
                  color: primaryTeal,
                ),
                const SizedBox(width: 8),
                Text(
                  AppStrings.phrase('Sales History (Live)', locale),
                  style: textStyle,
                ),
              ],
            ),
          ),
          PopupMenuItem(
            value: 'toggle_fullscreen',
            child: Row(
              children: [
                const Icon(
                  Icons.fullscreen_rounded,
                  size: 18,
                  color: primaryTeal,
                ),
                const SizedBox(width: 8),
                Text(AppStrings.get('fullscreen', locale), style: textStyle),
              ],
            ),
          ),
          const PopupMenuDivider(),
          if (isMobile) ...[
            PopupMenuItem(
              value: 'toggle_theme',
              child: Row(
                children: [
                  Icon(
                    appProvider.isDarkMode
                        ? Icons.light_mode_rounded
                        : Icons.dark_mode_rounded,
                    size: 18,
                    color: primaryTeal,
                  ),
                  const SizedBox(width: 8),
                  Text(
                    AppStrings.get(
                      appProvider.isDarkMode ? 'light_mode' : 'dark_mode',
                      locale,
                    ),
                    style: textStyle,
                  ),
                ],
              ),
            ),
            PopupMenuItem(
              value: 'toggle_lang',
              child: Row(
                children: [
                  const Icon(
                    Icons.language_rounded,
                    size: 18,
                    color: primaryTeal,
                  ),
                  const SizedBox(width: 8),
                  Text(
                    AppLocales.byCode(AppLocales.nextCode(appProvider.locale)).nativeName,
                    style: textStyle,
                  ),
                ],
              ),
            ),
            const PopupMenuDivider(),
          ],
          PopupMenuItem(
            value: 'scan_rx',
            child: Row(
              children: [
                const Icon(
                  Icons.camera_alt_outlined,
                  size: 18,
                  color: Colors.purple,
                ),
                const SizedBox(width: 8),
                Text(
                  AppStrings.phrase('Scan Rx', locale),
                  style: textStyle,
                ),
              ],
            ),
          ),
          PopupMenuItem(
            value: 'quick_refill',
            child: Row(
              children: [
                const Icon(
                  Icons.refresh_rounded,
                  size: 18,
                  color: Colors.orange,
                ),
                const SizedBox(width: 8),
                Text(
                  AppStrings.phrase('Quick Refill', locale),
                  style: textStyle,
                ),
              ],
            ),
          ),
          PopupMenuItem(
            value: 'add_medicine',
            child: Row(
              children: [
                const Icon(
                  Icons.add_circle_outline_rounded,
                  size: 18,
                  color: primaryTeal,
                ),
                const SizedBox(width: 8),
                Text(
                  AppStrings.phrase('Add Medicine', locale),
                  style: textStyle,
                ),
              ],
            ),
          ),
          PopupMenuItem(
            value: 'held_bills',
            child: Row(
              children: [
                const Icon(Icons.pause_circle_outline_rounded, size: 18),
                const SizedBox(width: 8),
                Text(
                  heldCount > 0
                      ? '${AppStrings.get('held_orders', locale)} ($heldCount)'
                      : AppStrings.get('held_orders', locale),
                  style: textStyle,
                ),
              ],
            ),
          ),
          PopupMenuItem(
            value: 'clear_cart',
            child: Row(
              children: [
                const Icon(Icons.cleaning_services_rounded, size: 18),
                const SizedBox(width: 8),
                Text(
                  AppStrings.get('clear_cart_menu', locale),
                  style: textStyle,
                ),
              ],
            ),
          ),
        ];
      },
    );
  }
}

class _HeaderActionButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;
  final Color bgColor;
  final VoidCallback? onTap;

  const _HeaderActionButton({
    required this.icon,
    required this.label,
    required this.color,
    required this.bgColor,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
        decoration: BoxDecoration(
          color: bgColor,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 18, color: color),
            const SizedBox(width: 8),
            Text(
              label,
              style: TextStyle(
                color: color,
                fontSize: 12,
                fontWeight: FontWeight.w700,
                letterSpacing: -0.2,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
