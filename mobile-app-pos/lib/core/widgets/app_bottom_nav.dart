import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../providers/app_provider.dart';
import '../../features/grocery_pos/screens/grocery_pos_screen.dart';
import '../../features/pharmacy_pos/screens/pharmacy_pos_screen.dart';
import '../../features/restaurant_pos/screens/pos_screen.dart';
import '../../features/retail_pos/screens/retail_pos_screen.dart';
import '../../features/wholesaler_pos/screens/wholesaler_pos_screen.dart';
import '../localization/app_i18n.dart';

enum AppNavTab { home, pos, profile }

/// Opens the active business POS terminal screen cleanly from any navigation entry point.
void openPosTerminal(BuildContext context, String businessType) {
  Widget target;
  switch (businessType.toLowerCase().trim()) {
    case 'restaurant':
      target = const POSScreen();
      break;
    case 'pharmacy':
      target = const PharmacyPOSScreen();
      break;
    case 'grocery':
      target = const GroceryPOSScreen();
      break;
    case 'wholesaler':
      target = const WholesalerPOSScreen();
      break;
    case 'retail':
    default:
      target = const RetailPOSScreen();
      break;
  }
  Navigator.push(context, MaterialPageRoute(builder: (_) => target));
}

/// Production-ready 3-button bottom navigation bar: **Home · POS · Profile**.
/// - Crisp floating dock with responsive max-width (clean on mobile, tablet & desktop).
/// - Elevated center POS action pill with brand gradient and subtle depth shadow.
/// - Smooth animated active indicator pill + haptic feedback + JSON i18n labels.
class AppBottomNav extends StatelessWidget {
  final AppNavTab currentTab;
  final VoidCallback onHomeTap;
  final VoidCallback onPosTap;
  final VoidCallback onProfileTap;
  final Color? accentColor;

  const AppBottomNav({
    super.key,
    required this.currentTab,
    required this.onHomeTap,
    required this.onPosTap,
    required this.onProfileTap,
    this.accentColor,
  });

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final isDark = app.isDarkMode;
    final accent = accentColor ?? const Color(0xFF0284C7);
    final accentLight = Color.lerp(accent, Colors.white, 0.22) ?? const Color(0xFF38BDF8);

    final surfaceBg = isDark
        ? const Color(0xFF12151E)
        : Colors.white;
    final borderColor = isDark
        ? const Color(0xFF252A38)
        : const Color(0xFFE2E8F0);
    final inactiveColor = isDark
        ? const Color(0xFF94A3B8)
        : const Color(0xFF64748B);

    final homeLabel = app.t('nav.home', fallback: AppI18n.instance.tPhrase('Home'));
    final posLabel = app.t('nav.pos', fallback: 'POS');
    final profileLabel = app.t('nav.profile', fallback: AppI18n.instance.tPhrase('Profile'));

    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 6, 14, 12),
        child: Center(
          heightFactor: 1.0,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 460),
            child: Container(
              height: 68,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
              decoration: BoxDecoration(
                color: surfaceBg,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: borderColor, width: 1),
                boxShadow: [
                  BoxShadow(
                    color: isDark
                        ? Colors.black.withValues(alpha: 0.45)
                        : const Color(0xFF0F172A).withValues(alpha: 0.09),
                    blurRadius: 26,
                    offset: const Offset(0, 10),
                  ),
                  BoxShadow(
                    color: isDark
                        ? Colors.black.withValues(alpha: 0.25)
                        : accent.withValues(alpha: 0.06),
                    blurRadius: 10,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: Row(
                children: [
                  // ── 1. HOME ──
                  Expanded(
                    child: _SideNavButton(
                      label: homeLabel,
                      icon: Icons.home_outlined,
                      activeIcon: Icons.home_rounded,
                      selected: currentTab == AppNavTab.home,
                      accent: accent,
                      inactiveColor: inactiveColor,
                      isDark: isDark,
                      onTap: () {
                        HapticFeedback.selectionClick();
                        onHomeTap();
                      },
                    ),
                  ),

                  const SizedBox(width: 8),

                  // ── 2. CENTER POS HERO BUTTON ──
                  Expanded(
                    flex: 1,
                    child: _CenterPosButton(
                      label: posLabel,
                      accent: accent,
                      accentLight: accentLight,
                      onTap: () {
                        HapticFeedback.mediumImpact();
                        onPosTap();
                      },
                    ),
                  ),

                  const SizedBox(width: 8),

                  // ── 3. PROFILE ──
                  Expanded(
                    child: _SideNavButton(
                      label: profileLabel,
                      icon: Icons.person_outline_rounded,
                      activeIcon: Icons.person_rounded,
                      selected: currentTab == AppNavTab.profile,
                      accent: accent,
                      inactiveColor: inactiveColor,
                      isDark: isDark,
                      onTap: () {
                        HapticFeedback.selectionClick();
                        onProfileTap();
                      },
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _SideNavButton extends StatelessWidget {
  final String label;
  final IconData icon;
  final IconData activeIcon;
  final bool selected;
  final Color accent;
  final Color inactiveColor;
  final bool isDark;
  final VoidCallback onTap;

  const _SideNavButton({
    required this.label,
    required this.icon,
    required this.activeIcon,
    required this.selected,
    required this.accent,
    required this.inactiveColor,
    required this.isDark,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        splashColor: accent.withValues(alpha: 0.12),
        highlightColor: accent.withValues(alpha: 0.06),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
          height: double.infinity,
          decoration: BoxDecoration(
            color: selected
                ? accent.withValues(alpha: isDark ? 0.18 : 0.10)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(
              color: selected
                  ? accent.withValues(alpha: isDark ? 0.35 : 0.22)
                  : Colors.transparent,
              width: 1,
            ),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              AnimatedScale(
                scale: selected ? 1.06 : 1.0,
                duration: const Duration(milliseconds: 200),
                curve: Curves.easeOutCubic,
                child: Icon(
                  selected ? activeIcon : icon,
                  size: 22,
                  color: selected ? accent : inactiveColor,
                ),
              ),
              const SizedBox(height: 2.5),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 11,
                  height: 1.1,
                  fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                  color: selected ? accent : inactiveColor,
                  letterSpacing: 0.1,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CenterPosButton extends StatefulWidget {
  final String label;
  final Color accent;
  final Color accentLight;
  final VoidCallback onTap;

  const _CenterPosButton({
    required this.label,
    required this.accent,
    required this.accentLight,
    required this.onTap,
  });

  @override
  State<_CenterPosButton> createState() => _CenterPosButtonState();
}

class _CenterPosButtonState extends State<_CenterPosButton> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return GestureDetector(
      onTapDown: (_) => setState(() => _pressed = true),
      onTapUp: (_) {
        setState(() => _pressed = false);
        widget.onTap();
      },
      onTapCancel: () => setState(() => _pressed = false),
      child: AnimatedScale(
        scale: _pressed ? 0.95 : 1.0,
        duration: const Duration(milliseconds: 120),
        curve: Curves.easeOut,
        child: Container(
          height: double.infinity,
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [widget.accent, widget.accentLight],
            ),
            borderRadius: BorderRadius.circular(18),
            boxShadow: [
              BoxShadow(
                color: widget.accent.withValues(alpha: _pressed ? 0.22 : 0.36),
                blurRadius: _pressed ? 8 : 16,
                offset: Offset(0, _pressed ? 2 : 5),
              ),
            ],
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(
                Icons.point_of_sale_rounded,
                size: 20,
                color: Colors.white,
              ),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  widget.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w900,
                    color: Colors.white,
                    letterSpacing: 0.4,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
