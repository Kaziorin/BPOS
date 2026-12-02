import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../core/providers/app_provider.dart';
import '../../../core/theme/theme_extensions.dart';
import '../providers/pharmacy_provider.dart';
import '../widgets/pharmacy_header.dart';
import '../widgets/category_sidebar.dart';
import '../widgets/category_selector.dart';
import '../widgets/medicine_grid.dart';
import '../widgets/quick_actions_bar.dart';
import '../widgets/generic_alternative_box.dart';
import '../widgets/pharmacy_cart_panel.dart';
import '../widgets/pharmacy_footer.dart';
import '../widgets/pharmacy_mobile_bottom_bar.dart';

class PharmacyPOSScreen extends StatefulWidget {
  const PharmacyPOSScreen({super.key});

  @override
  State<PharmacyPOSScreen> createState() => _PharmacyPOSScreenState();
}

class _PharmacyPOSScreenState extends State<PharmacyPOSScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        context.read<PharmacyProvider>().loadProducts(businessType: 'pharmacy');
      }
    });
  }

  void _openCartBottomSheet(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => ChangeNotifierProvider.value(
        value: context.read<PharmacyProvider>(),
        child: Container(
          height: MediaQuery.of(ctx).size.height * 0.88,
          decoration: BoxDecoration(
            color: ctx.isDark ? ctx.cardBg : Colors.white,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
          ),
          child: const ClipRRect(
            borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
            child: PharmacyCartPanel(isMobile: true),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
        backgroundColor: context.scaffoldBg,
        body: SafeArea(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final isMobile = constraints.maxWidth < 900;

              // ── MOBILE VIEW ──────────────────────────────────────
              if (isMobile) {
                final pharmacyProvider = context.watch<PharmacyProvider>();
                final locale = context.watch<AppProvider>().locale;
                return Column(
                  children: [
                    // Top Mobile Header
                    PharmacyHeader(
                      isMobile: true,
                      onOpenCart: () => _openCartBottomSheet(context),
                    ),
                    const Divider(height: 1),

                    if (pharmacyProvider.isMobileSearchOpen)
                      _PharmacyMobileSearchBar(
                        locale: locale,
                        provider: pharmacyProvider,
                      ),

                    // Unified Category & Quick Filter Toolbar on Mobile
                    const CategorySelector(),

                    // Products Area
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(10.0, 8.0, 10.0, 0),
                        child: Column(
                          children: [
                            const Expanded(
                              child: MedicineGrid(isMobile: true),
                            ),
                            const Padding(
                              padding: EdgeInsets.only(bottom: 6.0),
                              child: QuickActionsBar(),
                            ),
                          ],
                        ),
                      ),
                    ),

                    // Mobile Cart Bottom Bar
                    PharmacyMobileBottomBar(
                      onOpenCart: () => _openCartBottomSheet(context),
                    ),
                  ],
                );
              }

              // ── WEB / DESKTOP VIEW (Kept exactly as before) ───────
              return Column(
                children: [
                  Expanded(
                    child: Row(
                      children: [
                        // ── MAIN CONTENT (Left + Center) ──
                        Expanded(
                          flex: 7,
                          child: Container(
                            margin: const EdgeInsets.fromLTRB(12, 8, 6, 8),
                            decoration: BoxDecoration(
                              color: context.isDark ? context.cardBg : Colors.white,
                              borderRadius: BorderRadius.circular(20),
                              boxShadow: [
                                if (!context.isDark)
                                  BoxShadow(
                                    color: Colors.black.withValues(alpha: 0.03),
                                    blurRadius: 15,
                                    offset: const Offset(0, 4),
                                  ),
                              ],
                            ),
                            child: Column(
                              children: [
                                const PharmacyHeader(),
                                const Divider(height: 1),
                                Expanded(
                                  child: Row(
                                    children: [
                                      // Left Categories Sidebar
                                      const CategorySidebar(),

                                      // Center Medicine Grid Area
                                      Expanded(
                                        child: Column(
                                          children: [
                                            const SizedBox(height: 12),
                                            const Expanded(
                                              child: Padding(
                                                padding: EdgeInsets.symmetric(horizontal: 16.0),
                                                child: MedicineGrid(),
                                              ),
                                            ),
                                            const Padding(
                                              padding: EdgeInsets.fromLTRB(16, 0, 16, 12),
                                              child: GenericAlternativeBox(),
                                            ),
                                            const Padding(
                                              padding: EdgeInsets.fromLTRB(16, 0, 16, 12),
                                              child: QuickActionsBar(),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),

                        // ── CART PANEL (Right) ──
                        Expanded(
                          flex: 3,
                          child: Container(
                            margin: const EdgeInsets.fromLTRB(6, 8, 12, 8),
                            child: const PharmacyCartPanel(),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const PharmacyFooter(),
                ],
              );
            },
          ),
        ),
      );
  }
}

class _PharmacyMobileSearchBar extends StatefulWidget {
  final String locale;
  final PharmacyProvider provider;

  const _PharmacyMobileSearchBar({
    required this.locale,
    required this.provider,
  });

  @override
  State<_PharmacyMobileSearchBar> createState() =>
      _PharmacyMobileSearchBarState();
}

class _PharmacyMobileSearchBarState extends State<_PharmacyMobileSearchBar> {
  late final TextEditingController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = TextEditingController(text: widget.provider.searchQuery);
  }

  @override
  void didUpdateWidget(covariant _PharmacyMobileSearchBar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_ctrl.text != widget.provider.searchQuery &&
        widget.provider.searchQuery.isNotEmpty) {
      _ctrl.text = widget.provider.searchQuery;
      _ctrl.selection = TextSelection.collapsed(offset: _ctrl.text.length);
    }
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.locale == 'bn';
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 6, 12, 4),
      child: Material(
        color: context.cardBg,
        elevation: 0,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          height: 44,
          decoration: BoxDecoration(
            color: context.cardBg,
            borderRadius: BorderRadius.circular(14),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(
                  alpha: context.isDark ? 0.3 : 0.05,
                ),
                blurRadius: 16,
                offset: const Offset(0, 4),
              ),
              BoxShadow(
                color: Colors.black.withValues(
                  alpha: context.isDark ? 0.2 : 0.03,
                ),
                blurRadius: 4,
                offset: const Offset(0, 2),
              ),
            ],
          ),
          child: Row(
            children: [
              const SizedBox(width: 8),
              Container(
                width: 28,
                height: 28,
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [Color(0xFF009688), Color(0xFF26A69A)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.search_rounded,
                  color: Colors.white,
                  size: 16,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _ctrl,
                  autofocus: true,
                  onChanged: widget.provider.setSearchQuery,
                  style: TextStyle(
                    fontSize: 13,
                    color: context.textPrimary,
                    fontWeight: FontWeight.w500,
                    letterSpacing: 0.1,
                  ),
                  decoration: InputDecoration(
                    hintText: isBn
                        ? 'ঔষধের নাম, জেনেরিক বা বারকোড খুঁজুন...'
                        : 'Search medicine, generic or barcode...',
                    hintStyle: TextStyle(
                      color: context.textHint,
                      fontSize: 13,
                      fontWeight: FontWeight.w400,
                    ),
                    border: InputBorder.none,
                    isDense: true,
                    contentPadding: EdgeInsets.zero,
                  ),
                ),
              ),
              GestureDetector(
                onTap: () => widget.provider.setMobileSearchOpen(false),
                behavior: HitTestBehavior.opaque,
                child: Icon(
                  Icons.close_rounded,
                  color: context.textSecondary,
                  size: 18,
                ),
              ),
              const SizedBox(width: 10),
            ],
          ),
        ),
      ),
    );
  }
}
