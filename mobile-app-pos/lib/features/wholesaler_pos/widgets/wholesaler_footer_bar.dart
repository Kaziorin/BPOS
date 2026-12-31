import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../../core/providers/app_provider.dart';
import '../../../core/services/api_service.dart';
import '../providers/wholesaler_provider.dart';
import '../theme/wholesaler_colors.dart';
import 'wholesaler_dialogs.dart';
import '../../../core/widgets/live_sales_history_dialog.dart';

import '../../../core/localization/app_strings.dart';
import '../../../core/localization/app_i18n.dart';
// ─────────────────────────────────────────────────────────────────
// SINGLE-ROW PILL FOOTER BAR (Matching Web & Screenshot Exactly)
// ─────────────────────────────────────────────────────────────────
class WholesalerFooterBar extends StatelessWidget {
  const WholesalerFooterBar({super.key});

  @override
  Widget build(BuildContext context) {
    final isDark = context.watch<AppProvider>().isDarkMode;
    final w = context.watch<WholesalerProvider>();

    return Container(
      decoration: BoxDecoration(
        color: WholesalerColors.cardBg(isDark),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: WholesalerColors.border(isDark)),
        boxShadow: WholesalerColors.softShadow(isDark, elevation: 1.5),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isWide = constraints.maxWidth >= 1050;
          if (isWide) {
            return Row(
              children: [
                // ── Left: Utility Actions ────────────────────────
                Expanded(
                  flex: 12,
                  child: Row(
                    children: [
                      Expanded(
                        child: _ActionPill(
                          icon: Icons.person_add_rounded,
                          label: AppI18n.instance.tPhrase('Add Customer'),
                          isDark: isDark,
                          onTap: () => showDialog(
                            context: context,
                            builder: (_) => ChangeNotifierProvider.value(
                              value: context.read<WholesalerProvider>(),
                              child: const WCustomerDialog(initialTab: 1),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 5),
                      Expanded(
                        child: _ActionPill(
                          letter: 'H',
                          label: AppI18n.instance.tPhrase('Hold Order'),
                          isDark: isDark,
                          onTap: () {
                            if (w.items.isEmpty) {
                              _snack(
                                context,
                                AppI18n.instance.tPhrase('Add items first to hold an order'),
                              );
                              return;
                            }
                            showDialog(
                              context: context,
                              builder: (_) => ChangeNotifierProvider.value(
                                value: context.read<WholesalerProvider>(),
                                child: const WHoldOrderDialog(),
                              ),
                            );
                          },
                        ),
                      ),
                      const SizedBox(width: 5),
                      Expanded(
                        child: _ActionPill(
                          letter: 'R',
                          label: AppI18n.instance.tPhrase('Recent Orders'),
                          isDark: isDark,
                          onTap: () => showLiveSalesHistoryDialog(
                            context,
                            businessType: 'wholesaler',
                          ),
                        ),
                      ),
                      const SizedBox(width: 5),
                      Expanded(
                        child: _ActionPill(
                          letter: 'Q',
                          label: AppI18n.instance.tPhrase('Quotations'),
                          isDark: isDark,
                          onTap: () =>
                              _snack(context, AppI18n.instance.tPhrase('📋 Quotation module opening...')),
                        ),
                      ),
                      const SizedBox(width: 5),
                      Expanded(
                        child: _ActionPill(
                          letter: 'S',
                          label: AppI18n.instance.tPhrase('Stock Transfer'),
                          isDark: isDark,
                          onTap: () => _snack(
                            context,
                            AppI18n.instance.tPhrase('🔄 Stock Transfer module opening...'),
                          ),
                        ),
                      ),
                      const SizedBox(width: 5),
                      Expanded(
                        child: _ActionPill(
                          letter: 'S',
                          label: AppI18n.instance.tPhrase('Sales History'),
                          isDark: isDark,
                          onTap: () => showLiveSalesHistoryDialog(
                            context,
                            businessType: 'wholesaler',
                          ),
                        ),
                      ),
                    ],
                  ),
                ),

                // ── Vertical Divider ──────────────────────────────
                Container(
                  width: 1,
                  height: 22,
                  margin: const EdgeInsets.symmetric(horizontal: 8),
                  color: isDark
                      ? const Color(0xFF2E2B6B)
                      : const Color(0xFFCBD5E1),
                ),

                // ── Right: Metadata Info Chips ───────────────────
                Expanded(
                  flex: 10,
                  child: Row(
                    children: [
                      Expanded(
                        child: _MetaChip(
                          icon: Icons.warehouse_rounded,
                          label: AppI18n.instance.tPhrase('WAREHOUSE'),
                          value: w.selectedWarehouse.isNotEmpty
                              ? w.selectedWarehouse
                              : AppI18n.instance.tPhrase('Main Warehouse'),
                          isDark: isDark,
                          onTap: () => _pickWarehouse(context, w, isDark),
                        ),
                      ),
                      const SizedBox(width: 5),
                      Expanded(
                        child: _MetaChip(
                          icon: Icons.person_rounded,
                          label: AppI18n.instance.tPhrase('REP'),
                          value: w.salesRep.isNotEmpty ? w.salesRep : 'Faisal',
                          isDark: isDark,
                          onTap: () => _pickSalesRep(context, w, isDark),
                        ),
                      ),
                      const SizedBox(width: 5),
                      Expanded(
                        child: _MetaChip(
                          icon: Icons.calendar_today_rounded,
                          label: AppI18n.instance.tPhrase('DELIVERY'),
                          value: 'Oct 3, 2026',
                          isDark: isDark,
                          onTap: () => _pickDeliveryDate(context),
                        ),
                      ),
                      const SizedBox(width: 5),
                      Expanded(
                        child: _MetaChip(
                          icon: Icons.local_shipping_rounded,
                          label: AppI18n.instance.tPhrase('METHOD'),
                          value: w.deliveryMethod.isNotEmpty
                              ? w.deliveryMethod
                              : AppI18n.instance.tPhrase('Standard'),
                          isDark: isDark,
                          onTap: () => _pickDeliveryMethod(context, w, isDark),
                        ),
                      ),
                      const SizedBox(width: 5),
                      Expanded(
                        child: _MetaChip(
                          icon: Icons.credit_card_rounded,
                          label: AppI18n.instance.tPhrase('TERM'),
                          value: w.paymentTerm.isNotEmpty
                              ? w.paymentTerm
                              : AppI18n.instance.tPhrase('30 Days'),
                          isDark: isDark,
                          onTap: () => _pickPaymentTerm(context, w, isDark),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            );
          }

          // Horizontal scrollable on tablet / narrower screens
          return SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            physics: const BouncingScrollPhysics(),
            child: Row(
              children: [
                _ActionPill(
                  icon: Icons.person_add_rounded,
                  label: AppI18n.instance.tPhrase('Add Customer'),
                  isDark: isDark,
                  onTap: () => showDialog(
                    context: context,
                    builder: (_) => ChangeNotifierProvider.value(
                      value: context.read<WholesalerProvider>(),
                      child: const WCustomerDialog(initialTab: 1),
                    ),
                  ),
                ),
                const SizedBox(width: 6),
                _ActionPill(
                  letter: 'H',
                  label: AppI18n.instance.tPhrase('Hold Order'),
                  isDark: isDark,
                  onTap: () {
                    if (w.items.isEmpty) {
                      _snack(context, AppI18n.instance.tPhrase(AppI18n.instance.tPhrase('Add items first to hold an order')));
                      return;
                    }
                    showDialog(
                      context: context,
                      builder: (_) => ChangeNotifierProvider.value(
                        value: context.read<WholesalerProvider>(),
                        child: const WHoldOrderDialog(),
                      ),
                    );
                  },
                ),
                const SizedBox(width: 6),
                _ActionPill(
                  letter: 'R',
                  label: AppI18n.instance.tPhrase('Recent Orders'),
                  isDark: isDark,
                  onTap: () => showLiveSalesHistoryDialog(
                    context,
                    businessType: 'wholesaler',
                  ),
                ),
                const SizedBox(width: 6),
                _ActionPill(
                  letter: 'Q',
                  label: AppI18n.instance.tPhrase('Quotations'),
                  isDark: isDark,
                  onTap: () =>
                      _snack(context, AppI18n.instance.tPhrase('📋 Quotation module opening...')),
                ),
                const SizedBox(width: 6),
                _ActionPill(
                  letter: 'S',
                  label: AppI18n.instance.tPhrase('Stock Transfer'),
                  isDark: isDark,
                  onTap: () =>
                      _snack(context, AppI18n.instance.tPhrase(AppI18n.instance.tPhrase('🔄 Stock Transfer module opening...'))),
                ),
                const SizedBox(width: 6),
                _ActionPill(
                  letter: 'S',
                  label: AppI18n.instance.tPhrase('Sales History'),
                  isDark: isDark,
                  onTap: () => showLiveSalesHistoryDialog(
                    context,
                    businessType: 'wholesaler',
                  ),
                ),

                Container(
                  width: 1,
                  height: 22,
                  margin: const EdgeInsets.symmetric(horizontal: 8),
                  color: isDark
                      ? const Color(0xFF2E2B6B)
                      : const Color(0xFFCBD5E1),
                ),

                _MetaChip(
                  icon: Icons.warehouse_rounded,
                  label: AppI18n.instance.tPhrase('WAREHOUSE'),
                  value: w.selectedWarehouse.isNotEmpty
                      ? w.selectedWarehouse
                      : AppI18n.instance.tPhrase('Main Warehouse'),
                  isDark: isDark,
                  onTap: () => _pickWarehouse(context, w, isDark),
                ),
                const SizedBox(width: 6),
                _MetaChip(
                  icon: Icons.person_rounded,
                  label: AppI18n.instance.tPhrase('REP'),
                  value: w.salesRep.isNotEmpty ? w.salesRep : 'Faisal',
                  isDark: isDark,
                  onTap: () => _pickSalesRep(context, w, isDark),
                ),
                const SizedBox(width: 6),
                _MetaChip(
                  icon: Icons.calendar_today_rounded,
                  label: AppI18n.instance.tPhrase('DELIVERY'),
                  value: 'Oct 3, 2026',
                  isDark: isDark,
                  onTap: () => _pickDeliveryDate(context),
                ),
                const SizedBox(width: 6),
                _MetaChip(
                  icon: Icons.local_shipping_rounded,
                  label: AppI18n.instance.tPhrase('METHOD'),
                  value: w.deliveryMethod.isNotEmpty
                      ? w.deliveryMethod
                      : AppI18n.instance.tPhrase('Standard'),
                  isDark: isDark,
                  onTap: () => _pickDeliveryMethod(context, w, isDark),
                ),
                const SizedBox(width: 6),
                _MetaChip(
                  icon: Icons.credit_card_rounded,
                  label: AppI18n.instance.tPhrase('TERM'),
                  value: w.paymentTerm.isNotEmpty ? w.paymentTerm : AppI18n.instance.tPhrase('30 Days'),
                  isDark: isDark,
                  onTap: () => _pickPaymentTerm(context, w, isDark),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  static void _snack(BuildContext ctx, String msg) {
    ScaffoldMessenger.of(ctx).showSnackBar(
      SnackBar(
        content: Text(msg),
        behavior: SnackBarBehavior.floating,
        backgroundColor: const Color(0xFF146EF5),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
        duration: const Duration(seconds: 1),
      ),
    );
  }

  static void _pickWarehouse(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    const warehouses = [
      'Main Warehouse',
      'WH-01 Main',
      'WH-02 Annex',
      'WH-03 Cold Store',
    ];
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        title: Text(
          AppI18n.instance.tPhrase('Select Warehouse'),
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w800,
            color: isDark ? const Color(0xFFE0E7FF) : const Color(0xFF10213D),
          ),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: warehouses
              .map(
                (wh) => ListTile(
                  dense: true,
                  leading: Icon(
                    Icons.warehouse_rounded,
                    color: w.selectedWarehouse == wh
                        ? const Color(0xFF146EF5)
                        : (isDark
                              ? const Color(0xFF818CF8)
                              : const Color(0xFF64748B)),
                  ),
                  title: Text(
                    wh,
                    style: TextStyle(
                      fontWeight: w.selectedWarehouse == wh
                          ? FontWeight.w800
                          : FontWeight.w600,
                      color: w.selectedWarehouse == wh
                          ? const Color(0xFF146EF5)
                          : (isDark ? Colors.white : const Color(0xFF10213D)),
                    ),
                  ),
                  trailing: w.selectedWarehouse == wh
                      ? const Icon(
                          Icons.check_rounded,
                          color: Color(0xFF146EF5),
                          size: 18,
                        )
                      : null,
                  onTap: () {
                    w.setWarehouse(wh);
                    Navigator.pop(context);
                  },
                ),
              )
              .toList(),
        ),
      ),
    );
  }

  static void _pickSalesRep(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    const reps = ['Faisal', 'John Smith', 'Sarah Connor', 'Michael Scott'];
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        title: Text(
          AppI18n.instance.tPhrase('Select Sales Rep'),
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w800,
            color: isDark ? const Color(0xFFE0E7FF) : const Color(0xFF10213D),
          ),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: reps
              .map(
                (rep) => ListTile(
                  dense: true,
                  leading: Icon(
                    Icons.person_rounded,
                    color: w.salesRep == rep
                        ? const Color(0xFF146EF5)
                        : (isDark
                              ? const Color(0xFF818CF8)
                              : const Color(0xFF64748B)),
                  ),
                  title: Text(
                    rep,
                    style: TextStyle(
                      fontWeight: w.salesRep == rep
                          ? FontWeight.w800
                          : FontWeight.w600,
                      color: w.salesRep == rep
                          ? const Color(0xFF146EF5)
                          : (isDark ? Colors.white : const Color(0xFF10213D)),
                    ),
                  ),
                  trailing: w.salesRep == rep
                      ? const Icon(
                          Icons.check_rounded,
                          color: Color(0xFF146EF5),
                          size: 18,
                        )
                      : null,
                  onTap: () {
                    w.setSalesRep(rep);
                    Navigator.pop(context);
                  },
                ),
              )
              .toList(),
        ),
      ),
    );
  }

  static Future<void> _pickDeliveryDate(BuildContext context) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now().add(const Duration(days: 3)),
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 90)),
    );
    if (picked != null && context.mounted) {
      _snack(
        context,
        'Delivery Date set to ${DateFormat('MMM d, yyyy').format(picked)}',
      );
    }
  }

  static void _pickDeliveryMethod(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    const methods = [
      'Standard',
      'Express Cargo',
      'Customer Pickup',
      'Courier / Freight',
    ];
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        title: Text(
          AppI18n.instance.tPhrase('Delivery Method'),
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w800,
            color: isDark ? const Color(0xFFE0E7FF) : const Color(0xFF10213D),
          ),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: methods
              .map(
                (m) => ListTile(
                  dense: true,
                  leading: Icon(
                    Icons.local_shipping_rounded,
                    color: w.deliveryMethod == m
                        ? const Color(0xFF146EF5)
                        : (isDark
                              ? const Color(0xFF818CF8)
                              : const Color(0xFF64748B)),
                  ),
                  title: Text(
                    m,
                    style: TextStyle(
                      fontWeight: w.deliveryMethod == m
                          ? FontWeight.w800
                          : FontWeight.w600,
                      color: w.deliveryMethod == m
                          ? const Color(0xFF146EF5)
                          : (isDark ? Colors.white : const Color(0xFF10213D)),
                    ),
                  ),
                  trailing: w.deliveryMethod == m
                      ? const Icon(
                          Icons.check_rounded,
                          color: Color(0xFF146EF5),
                          size: 18,
                        )
                      : null,
                  onTap: () {
                    w.setDeliveryMethod(m);
                    Navigator.pop(context);
                  },
                ),
              )
              .toList(),
        ),
      ),
    );
  }

  static void _pickPaymentTerm(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    const terms = [
      '30 Days',
      'Immediate Cash',
      '15 Days',
      '45 Days',
      '60 Days',
    ];
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        title: Text(
          AppI18n.instance.tPhrase('Payment Term'),
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w800,
            color: isDark ? const Color(0xFFE0E7FF) : const Color(0xFF10213D),
          ),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: terms
              .map(
                (t) => ListTile(
                  dense: true,
                  leading: Icon(
                    Icons.credit_card_rounded,
                    color: w.paymentTerm == t
                        ? const Color(0xFF146EF5)
                        : (isDark
                              ? const Color(0xFF818CF8)
                              : const Color(0xFF64748B)),
                  ),
                  title: Text(
                    t,
                    style: TextStyle(
                      fontWeight: w.paymentTerm == t
                          ? FontWeight.w800
                          : FontWeight.w600,
                      color: w.paymentTerm == t
                          ? const Color(0xFF146EF5)
                          : (isDark ? Colors.white : const Color(0xFF10213D)),
                    ),
                  ),
                  trailing: w.paymentTerm == t
                      ? const Icon(
                          Icons.check_rounded,
                          color: Color(0xFF146EF5),
                          size: 18,
                        )
                      : null,
                  onTap: () {
                    w.setPaymentTerm(t);
                    Navigator.pop(context);
                  },
                ),
              )
              .toList(),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────
// ACTION PILL BUTTON (Matching Screenshot items 1 to 6)
// ─────────────────────────────────────────────────────────────────
class _ActionPill extends StatefulWidget {
  final IconData? icon;
  final String? letter;
  final String label;
  final bool isDark;
  final VoidCallback onTap;

  const _ActionPill({
    this.icon,
    this.letter,
    required this.label,
    required this.isDark,
    required this.onTap,
  });

  @override
  State<_ActionPill> createState() => _ActionPillState();
}

class _ActionPillState extends State<_ActionPill> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    final isDark = widget.isDark;

    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: InkWell(
        onTap: widget.onTap,
        borderRadius: BorderRadius.circular(6),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 140),
          height: 35,
          padding: const EdgeInsets.symmetric(horizontal: 8),
          decoration: BoxDecoration(
            color: _hovered
                ? (isDark
                      ? WholesalerColors.surfaceBg(isDark)
                      : const Color(0xFFEBF3FE))
                : (isDark
                      ? WholesalerColors.surfaceBg(isDark)
                      : const Color(0xFFF5FAFE)),
            borderRadius: BorderRadius.circular(6),
            border: Border.all(
              color: _hovered
                  ? WholesalerColors.primary
                  : WholesalerColors.border(isDark),
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            mainAxisSize: MainAxisSize.min,
            children: [
              // Circular badge with icon or letter (e.g. H, R, Q, S)
              Container(
                width: 22,
                height: 22,
                decoration: BoxDecoration(
                  color: isDark
                      ? WholesalerColors.cardBg(isDark)
                      : const Color(0xFFEBF3FE),
                  shape: BoxShape.circle,
                  border: Border.all(color: WholesalerColors.border(isDark)),
                ),
                child: Center(
                  child: widget.icon != null
                      ? Icon(
                          widget.icon,
                          size: 12,
                          color: WholesalerColors.primary,
                        )
                      : Text(
                          widget.letter ?? '',
                          style: const TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w900,
                            color: Color(0xFF146EF5),
                            height: 1.0,
                          ),
                        ),
                ),
              ),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  widget.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: isDark
                        ? const Color(0xFFF1F5F9)
                        : const Color(0xFF10213D),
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

// ─────────────────────────────────────────────────────────────────
// METADATA CHIP (Matching Screenshot right-side items)
// ─────────────────────────────────────────────────────────────────
class _MetaChip extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final bool isDark;
  final VoidCallback? onTap;

  const _MetaChip({
    required this.icon,
    required this.label,
    required this.value,
    required this.isDark,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(6),
      child: Container(
        height: 35,
        padding: const EdgeInsets.symmetric(horizontal: 7),
        decoration: BoxDecoration(
          color: isDark
              ? WholesalerColors.surfaceBg(isDark)
              : const Color(0xFFF5FAFE),
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: WholesalerColors.border(isDark)),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          mainAxisSize: MainAxisSize.min,
          children: [
            // Circular icon badge
            Container(
              width: 22,
              height: 22,
              decoration: BoxDecoration(
                color: isDark
                    ? WholesalerColors.cardBg(isDark)
                    : const Color(0xFFEBF3FE),
                borderRadius: BorderRadius.circular(4),
                border: Border.all(color: WholesalerColors.border(isDark)),
              ),
              child: Icon(icon, size: 11.5, color: WholesalerColors.primary),
            ),
            const SizedBox(width: 6),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 7.5,
                      fontWeight: FontWeight.w900,
                      color: isDark
                          ? const Color(0xFF818CF8)
                          : const Color(0xFF64748B),
                      letterSpacing: 0.4,
                      height: 1.0,
                    ),
                  ),
                  const SizedBox(height: 1),
                  Text(
                    value,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      color: isDark ? Colors.white : const Color(0xFF10213D),
                      height: 1.1,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────
// MOBILE BOTTOM SHEET: Full Options Modal (Matching Screenshot Exactly)
// ─────────────────────────────────────────────────────────────────
void showWholesalerMobileOptions(
  BuildContext context,
  WholesalerProvider w,
  bool isDark,
) {
  showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) => ChangeNotifierProvider.value(
      value: w,
      child: _MobileOptionsSheet(isDark: isDark),
    ),
  );
}

class _MobileOptionsSheet extends StatelessWidget {
  final bool isDark;
  const _MobileOptionsSheet({required this.isDark});

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    final w = context.watch<WholesalerProvider>();

    return Container(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.of(context).size.height * 0.90,
      ),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF111827) : const Color(0xFFF8FAFC),
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Handle + Header
            Container(
              padding: const EdgeInsets.fromLTRB(16, 8, 10, 10),
              decoration: BoxDecoration(
                color: isDark ? WholesalerColors.cardBg(isDark) : Colors.white,
                borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(24),
                ),
                border: Border(
                  bottom: BorderSide(
                    color: isDark
                        ? WholesalerColors.border(isDark)
                        : const Color(0xFFE2E8F0),
                  ),
                ),
              ),
              child: Column(
                children: [
                  Center(
                    child: Container(
                      width: 42,
                      height: 4.5,
                      margin: const EdgeInsets.only(bottom: 10),
                      decoration: BoxDecoration(
                        color: isDark
                            ? Colors.white24
                            : const Color(0xFFCBD5E1),
                        borderRadius: BorderRadius.circular(3),
                      ),
                    ),
                  ),
                  Row(
                    children: [
                      Container(
                        width: 38,
                        height: 38,
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [Color(0xFF5C52EE), Color(0xFF4338CA)],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                          borderRadius: BorderRadius.circular(11),
                          boxShadow: [
                            BoxShadow(
                              color: const Color(
                                0xFF4F46E5,
                              ).withValues(alpha: 0.35),
                              blurRadius: 8,
                              offset: const Offset(0, 3),
                            ),
                          ],
                        ),
                        child: const Icon(
                          Icons.grid_view_rounded,
                          color: Colors.white,
                          size: 20,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              AppI18n.instance.tPhrase('Quick Actions & Options'),
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w800,
                                color: isDark
                                    ? Colors.white
                                    : const Color(0xFF0F172A),
                                letterSpacing: -0.2,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              AppI18n.instance.tPhrase('Manage customer, orders, stock & reports'),
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w500,
                                color: isDark
                                    ? const Color(0xFF94A3B8)
                                    : const Color(0xFF64748B),
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close_rounded),
                        color: isDark
                            ? Colors.white70
                            : const Color(0xFF64748B),
                        onPressed: () => Navigator.pop(context),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            // Scrollable Content
            Flexible(
              child: SingleChildScrollView(
                physics: const BouncingScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Section 1: QUICK ACTIONS
                    Text(
                      AppI18n.instance.tPhrase('QUICK ACTIONS'),
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.8,
                        color: isDark
                            ? const Color(0xFF818CF8)
                            : const Color(0xFF64748B),
                      ),
                    ),
                    const SizedBox(height: 10),
                    GridView.count(
                      crossAxisCount: 3,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      mainAxisSpacing: 10,
                      crossAxisSpacing: 10,
                      childAspectRatio: 0.95,
                      children: [
                        // 1. Customer
                        _QuickActionCard(
                          icon: Icons.person_add_alt_1_rounded,
                          iconColor: const Color(0xFF6366F1),
                          bgColor: isDark
                              ? const Color(0xFF312E81).withValues(alpha: 0.5)
                              : const Color(0xFFEEF2FF),
                          title: AppI18n.instance.tPhrase('Customer'),
                          subtitle: AppI18n.instance.tPhrase('Add / Search'),
                          isDark: isDark,
                          onTap: () {
                            Navigator.pop(context);
                            showDialog(
                              context: context,
                              builder: (_) => ChangeNotifierProvider.value(
                                value: w,
                                child: const WCustomerDialog(),
                              ),
                            );
                          },
                        ),
                        // 2. Hold Order
                        _QuickActionCard(
                          icon: Icons.pause_circle_filled_rounded,
                          iconColor: const Color(0xFFF59E0B),
                          bgColor: isDark
                              ? const Color(0xFF78350F).withValues(alpha: 0.4)
                              : const Color(0xFFFEF3C7),
                          title: AppI18n.instance.tPhrase('Hold Order'),
                          subtitle: AppI18n.instance.tPhrase('Park Current'),
                          isDark: isDark,
                          onTap: () {
                            Navigator.pop(context);
                            if (w.items.isEmpty) {
                              WholesalerFooterBar._snack(
                                context,
                                AppI18n.instance.tPhrase('Add items first to hold an order'),
                              );
                              return;
                            }
                            showDialog(
                              context: context,
                              builder: (_) => ChangeNotifierProvider.value(
                                value: w,
                                child: const WHoldOrderDialog(),
                              ),
                            );
                          },
                        ),
                        // 3. Recent Orders
                        _QuickActionCard(
                          icon: Icons.history_rounded,
                          iconColor: const Color(0xFF3B82F6),
                          bgColor: isDark
                              ? const Color(0xFF1E3A8A).withValues(alpha: 0.4)
                              : const Color(0xFFDBEAFE),
                          title: AppI18n.instance.tPhrase('Recent Orders'),
                          subtitle: AppI18n.instance.tPhrase('View All'),
                          isDark: isDark,
                          onTap: () {
                            Navigator.pop(context);
                            showLiveSalesHistoryDialog(
                              context,
                              businessType: 'wholesaler',
                            );
                          },
                        ),
                        // 4. Quotations
                        _QuickActionCard(
                          icon: Icons.request_quote_rounded,
                          iconColor: const Color(0xFFA855F7),
                          bgColor: isDark
                              ? const Color(0xFF581C87).withValues(alpha: 0.4)
                              : const Color(0xFFF3E8FF),
                          title: AppI18n.instance.tPhrase('Quotations'),
                          subtitle: AppI18n.instance.tPhrase('Create / View'),
                          isDark: isDark,
                          onTap: () {
                            Navigator.pop(context);
                            _showQuotations(context, w, isDark);
                          },
                        ),
                        // 5. Stock Transfer
                        _QuickActionCard(
                          icon: Icons.swap_horiz_rounded,
                          iconColor: const Color(0xFF10B981),
                          bgColor: isDark
                              ? const Color(0xFF064E3B).withValues(alpha: 0.4)
                              : const Color(0xFFD1FAE5),
                          title: AppI18n.instance.tPhrase('Stock Transfer'),
                          subtitle: AppI18n.instance.tPhrase('Warehouses'),
                          isDark: isDark,
                          onTap: () {
                            Navigator.pop(context);
                            _showStockTransfer(context, w, isDark);
                          },
                        ),
                        // 6. Sales History
                        _QuickActionCard(
                          icon: Icons.receipt_long_rounded,
                          iconColor: const Color(0xFF06B6D4),
                          bgColor: isDark
                              ? const Color(0xFF164E63).withValues(alpha: 0.4)
                              : const Color(0xFFCFFAFE),
                          title: AppI18n.instance.tPhrase('Sales History'),
                          subtitle: AppI18n.instance.tPhrase('Transactions'),
                          isDark: isDark,
                          onTap: () {
                            Navigator.pop(context);
                            showLiveSalesHistoryDialog(
                              context,
                              businessType: 'wholesaler',
                            );
                          },
                        ),
                        // 7. Returns
                        _QuickActionCard(
                          icon: Icons.replay_rounded,
                          iconColor: const Color(0xFFEF4444),
                          bgColor: isDark
                              ? const Color(0xFF7F1D1D).withValues(alpha: 0.4)
                              : const Color(0xFFFEE2E2),
                          title: AppI18n.instance.tPhrase('Returns'),
                          subtitle: AppI18n.instance.tPhrase('Manage'),
                          isDark: isDark,
                          onTap: () {
                            Navigator.pop(context);
                            _showReturns(context, w, isDark);
                          },
                        ),
                        // 8. Expense
                        _QuickActionCard(
                          icon: Icons.add_card_rounded,
                          iconColor: const Color(0xFFEC4899),
                          bgColor: isDark
                              ? const Color(0xFF831843).withValues(alpha: 0.4)
                              : const Color(0xFFFCE7F3),
                          title: AppI18n.instance.tPhrase('Expense'),
                          subtitle: AppI18n.instance.tPhrase('Add Expense'),
                          isDark: isDark,
                          onTap: () {
                            Navigator.pop(context);
                            _showExpense(context, w, isDark);
                          },
                        ),
                        // 9. More
                        _QuickActionCard(
                          icon: Icons.more_horiz_rounded,
                          iconColor: const Color(0xFF64748B),
                          bgColor: isDark
                              ? const Color(0xFF334155).withValues(alpha: 0.4)
                              : const Color(0xFFF1F5F9),
                          title: AppI18n.instance.tPhrase('More'),
                          subtitle: AppI18n.instance.tPhrase('Options'),
                          isDark: isDark,
                          onTap: () {
                            Navigator.pop(context);
                            _showMoreOptions(context, w, isDark);
                          },
                        ),
                      ],
                    ),

                    const SizedBox(height: 18),

                    // Section 2: ORDER & WAREHOUSE INFO
                    Text(
                      AppI18n.instance.tPhrase('ORDER & WAREHOUSE INFO'),
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.8,
                        color: isDark
                            ? const Color(0xFF818CF8)
                            : const Color(0xFF64748B),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Container(
                      decoration: BoxDecoration(
                        color: isDark
                            ? WholesalerColors.cardBg(isDark)
                            : Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: isDark
                              ? WholesalerColors.border(isDark)
                              : const Color(0xFFE2E8F0),
                          width: 1,
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(
                              alpha: isDark ? 0.2 : 0.03,
                            ),
                            blurRadius: 8,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Column(
                        children: [
                          _InfoRow(
                            icon: Icons.warehouse_rounded,
                            iconColor: const Color(0xFF6366F1),
                            bgColor: const Color(0xFFEEF2FF),
                            label: AppI18n.instance.tPhrase('Warehouse'),
                            value: w.selectedWarehouse.isNotEmpty
                                ? w.selectedWarehouse
                                : AppI18n.instance.tPhrase('All Warehouses'),
                            isDark: isDark,
                            onTap: () => WholesalerFooterBar._pickWarehouse(
                              context,
                              w,
                              isDark,
                            ),
                          ),
                          _infoDivider(isDark),
                          _InfoRow(
                            icon: Icons.person_rounded,
                            iconColor: const Color(0xFF3B82F6),
                            bgColor: const Color(0xFFDBEAFE),
                            label: AppI18n.instance.tPhrase('Sales Rep'),
                            value: w.salesRep.isNotEmpty
                                ? w.salesRep
                                : 'John Smith',
                            isDark: isDark,
                            onTap: () => WholesalerFooterBar._pickSalesRep(
                              context,
                              w,
                              isDark,
                            ),
                          ),
                          _infoDivider(isDark),
                          _InfoRow(
                            icon: Icons.calendar_today_rounded,
                            iconColor: const Color(0xFFF59E0B),
                            bgColor: const Color(0xFFFEF3C7),
                            label: AppI18n.instance.tPhrase('Delivery Date'),
                            value: w.deliveryDate,
                            isDark: isDark,
                            onTap: () => _pickDeliveryDate(context, w),
                          ),
                          _infoDivider(isDark),
                          _InfoRow(
                            icon: Icons.local_shipping_rounded,
                            iconColor: const Color(0xFF10B981),
                            bgColor: const Color(0xFFD1FAE5),
                            label: AppI18n.instance.tPhrase('Delivery Method'),
                            value: w.deliveryMethod.isNotEmpty
                                ? w.deliveryMethod
                                : AppI18n.instance.tPhrase('Our Delivery'),
                            isDark: isDark,
                            onTap: () =>
                                WholesalerFooterBar._pickDeliveryMethod(
                                  context,
                                  w,
                                  isDark,
                                ),
                          ),
                          _infoDivider(isDark),
                          _InfoRow(
                            icon: Icons.credit_card_rounded,
                            iconColor: const Color(0xFF8B5CF6),
                            bgColor: const Color(0xFFEDE9FE),
                            label: AppI18n.instance.tPhrase('Payment Term'),
                            value: w.paymentTerm.isNotEmpty
                                ? w.paymentTerm
                                : AppI18n.instance.tPhrase('30 Days'),
                            isDark: isDark,
                            onTap: () => WholesalerFooterBar._pickPaymentTerm(
                              context,
                              w,
                              isDark,
                            ),
                          ),
                          _infoDivider(isDark),
                          _InfoRow(
                            icon: Icons.percent_rounded,
                            iconColor: const Color(0xFF06B6D4),
                            bgColor: const Color(0xFFCFFAFE),
                            label: AppI18n.instance.tPhrase('Commission'),
                            value:
                                '${w.commission}% (${AppStrings.currency}${w.commissionAmount.toStringAsFixed(0)})',
                            isDark: isDark,
                            onTap: () => _pickCommission(context, w, isDark),
                          ),
                          _infoDivider(isDark),
                          _InfoRow(
                            icon: Icons.edit_note_rounded,
                            iconColor: const Color(0xFF64748B),
                            bgColor: const Color(0xFFF1F5F9),
                            label: AppI18n.instance.tPhrase('Note'),
                            value: w.note.isNotEmpty ? w.note : AppI18n.instance.tPhrase('Add Note'),
                            isDark: isDark,
                            onTap: () => _pickNote(context, w, isDark),
                          ),
                          _infoDivider(isDark),
                          _InfoRow(
                            icon: Icons.attach_file_rounded,
                            iconColor: const Color(0xFF64748B),
                            bgColor: const Color(0xFFF1F5F9),
                            label: AppI18n.instance.tPhrase('Attachments'),
                            value: '${w.attachmentsCount} ${AppI18n.instance.tPhrase('Files')}',
                            isDark: isDark,
                            onTap: () => _pickAttachments(context, w, isDark),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _infoDivider(bool isDark) {
    return Divider(
      height: 1,
      thickness: 1,
      color: isDark ? WholesalerColors.border(isDark) : const Color(0xFFF1F5F9),
    );
  }

  static Future<void> _pickDeliveryDate(
    BuildContext context,
    WholesalerProvider w,
  ) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now().add(const Duration(days: 3)),
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 90)),
    );
    if (picked != null && context.mounted) {
      final formatted = DateFormat('dd MMM, yyyy • 10:00 AM').format(picked);
      w.setDeliveryDate(formatted);
      WholesalerFooterBar._snack(context, 'Delivery Date set to $formatted');
    }
  }

  static void _pickCommission(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    final controller = TextEditingController(text: w.commission.toString());
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        title: Text(
          AppI18n.instance.tPhrase('Set Commission (%)'),
          style: TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w800,
            color: isDark ? Colors.white : const Color(0xFF10213D),
          ),
        ),
        content: TextField(
          controller: controller,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: InputDecoration(
            hintText: AppI18n.instance.tPhrase('Enter commission %'),
            suffixText: '%',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(AppI18n.instance.tPhrase('Cancel')),
          ),
          ElevatedButton(
            onPressed: () {
              final val = double.tryParse(controller.text);
              if (val != null) {
                w.setCommission(val);
              }
              Navigator.pop(context);
            },
            child: Text(AppI18n.instance.tPhrase('Save')),
          ),
        ],
      ),
    );
  }

  static void _pickNote(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    final controller = TextEditingController(text: w.note);
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        title: Text(
          AppI18n.instance.tPhrase('Order Note'),
          style: TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w800,
            color: isDark ? Colors.white : const Color(0xFF10213D),
          ),
        ),
        content: TextField(
          controller: controller,
          maxLines: 3,
          decoration: InputDecoration(
            hintText: AppI18n.instance.tPhrase('Add instructions, delivery remarks...'),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(AppI18n.instance.tPhrase('Cancel')),
          ),
          ElevatedButton(
            onPressed: () {
              w.setNote(controller.text.trim());
              Navigator.pop(context);
            },
            child: Text(AppI18n.instance.tPhrase('Save')),
          ),
        ],
      ),
    );
  }

  static void _pickAttachments(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        title: Text(
          AppI18n.instance.tPhrase('Attachments'),
          style: TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w800,
            color: isDark ? Colors.white : const Color(0xFF10213D),
          ),
        ),
        content: Text(
          'Attach PO documents, invoice slips, or delivery challans.\nCurrent: ${w.attachmentsCount} files attached.',
          style: TextStyle(
            fontSize: 13,
            color: isDark ? const Color(0xFF94A3B8) : const Color(0xFF64748B),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(AppI18n.instance.tPhrase('Close')),
          ),
          ElevatedButton.icon(
            onPressed: () {
              w.setAttachmentsCount(w.attachmentsCount + 1);
              Navigator.pop(context);
              WholesalerFooterBar._snack(
                context,
                AppI18n.instance.tPhrase('Challan attached successfully'),
              );
            },
            icon: const Icon(Icons.upload_file_rounded, size: 16),
            label: Text(AppI18n.instance.tPhrase('Add File')),
          ),
        ],
      ),
    );
  }

  static void _showQuotations(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    final future = ApiService.instance.fetchQuotations(
      businessType: 'wholesaler',
    );
    bool saving = false;
    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => Dialog(
          backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          insetPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 24,
          ),
          child: Container(
            width: 420,
            padding: const EdgeInsets.all(18),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(
                        Icons.request_quote_rounded,
                        color: Color(0xFFA855F7),
                        size: 22,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          AppI18n.instance.tPhrase('Quotations'),
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: isDark
                                ? Colors.white
                                : const Color(0xFF10213D),
                          ),
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close_rounded),
                        onPressed: () => Navigator.pop(ctx),
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(
                          minWidth: 32,
                          minHeight: 32,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Customer: ${w.customer.name.isNotEmpty ? w.customer.name : AppI18n.instance.tPhrase("Walk-in")} • Cart items: ${w.items.length}',
                    style: TextStyle(
                      fontSize: 12.5,
                      color: isDark
                          ? const Color(0xFF94A3B8)
                          : const Color(0xFF64748B),
                    ),
                  ),
                  const SizedBox(height: 12),
                  FutureBuilder<List<Map<String, dynamic>>>(
                    future: future,
                    builder: (_, snap) {
                      if (snap.connectionState == ConnectionState.waiting) {
                        return const Padding(
                          padding: EdgeInsets.symmetric(vertical: 20),
                          child: Center(
                            child: CircularProgressIndicator(
                              color: Color(0xFFA855F7),
                            ),
                          ),
                        );
                      }
                      final list = snap.data ?? [];
                      if (list.isEmpty) {
                        return Padding(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          child: Text(
                            AppI18n.instance.tPhrase('No quotations found yet.'),
                            style: TextStyle(
                              fontSize: 12.5,
                              color: isDark
                                  ? const Color(0xFF94A3B8)
                                  : const Color(0xFF64748B),
                            ),
                          ),
                        );
                      }
                      return ConstrainedBox(
                        constraints: const BoxConstraints(maxHeight: 220),
                        child: SingleChildScrollView(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: list.take(8).map((q) {
                              final qNo = q['quotationNo']?.toString() ?? 'QUO';
                              final status = q['status']?.toString() ?? AppI18n.instance.tPhrase('DRAFT');
                              final total =
                                  (q['total'] as num?)?.toDouble() ?? 0;
                              final cust =
                                  q['customerName']?.toString() ?? AppI18n.instance.tPhrase('Customer');
                              return Container(
                                margin: const EdgeInsets.only(bottom: 6),
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 8,
                                ),
                                decoration: BoxDecoration(
                                  color: isDark
                                      ? const Color(0xFF111827)
                                      : const Color(0xFFF8FAFC),
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(
                                    color: isDark
                                        ? WholesalerColors.border(isDark)
                                        : const Color(0xFFE2E8F0),
                                  ),
                                ),
                                child: Row(
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            qNo,
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w700,
                                              fontSize: 12.5,
                                            ),
                                          ),
                                          Text(
                                            '$cust • ${AppStrings.currency}${total.toStringAsFixed(0)}',
                                            style: TextStyle(
                                              fontSize: 11,
                                              color: isDark
                                                  ? Colors.white60
                                                  : Colors.grey.shade600,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 8,
                                        vertical: 3,
                                      ),
                                      decoration: BoxDecoration(
                                        color: const Color(0xFFF3E8FF),
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      child: Text(
                                        status,
                                        style: const TextStyle(
                                          fontSize: 10,
                                          fontWeight: FontWeight.w700,
                                          color: Color(0xFFA855F7),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              );
                            }).toList(),
                          ),
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: 14),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      TextButton(
                        onPressed: () => Navigator.pop(ctx),
                        child: Text(AppI18n.instance.tPhrase('Close')),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFFA855F7),
                          foregroundColor: Colors.white,
                        ),
                        onPressed: (saving || w.items.isEmpty)
                            ? null
                            : () async {
                                setState(() => saving = true);
                                final itemsPayload = w.items
                                    .map(
                                      (it) => {
                                        'productId': it.product.id,
                                        'qty': it.qty,
                                        'unitPrice': it.unitPrice,
                                      },
                                    )
                                    .toList();
                                final res = await ApiService.instance
                                    .createQuotation(
                                      items: itemsPayload,
                                      customerId: w.customer.id != 'walkin'
                                          ? w.customer.id
                                          : null,
                                      note: w.note,
                                      businessType: 'wholesaler',
                                    );
                                if (!ctx.mounted) return;
                                setState(() => saving = false);
                                Navigator.pop(ctx);
                                if (res != null) {
                                  WholesalerFooterBar._snack(
                                    context,
                                    'Quotation ${res['quoteNo'] ?? ''} saved to database',
                                  );
                                } else {
                                  WholesalerFooterBar._snack(
                                    context,
                                    AppI18n.instance.tPhrase('Failed to save quotation'),
                                  );
                                }
                              },
                        icon: saving
                            ? const SizedBox(
                                width: 14,
                                height: 14,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Icon(Icons.add_rounded, size: 16),
                        label: Text(
                          w.items.isEmpty ? 'Add Items First' : AppI18n.instance.tPhrase('Save as Quote'),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  static void _showStockTransfer(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    final whFuture = ApiService.instance.fetchWarehouses(
      businessType: 'wholesaler',
    );
    final trfFuture = ApiService.instance.fetchStockTransfers(
      businessType: 'wholesaler',
    );
    final qtyCtrl = TextEditingController(text: '1');
    final noteCtrl = TextEditingController();
    String? fromId;
    String? toId;
    String? productId = w.allProducts.isNotEmpty
        ? w.allProducts.first.id
        : null;
    bool submitting = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => Dialog(
          backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          insetPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 24,
          ),
          child: Container(
            width: 420,
            padding: const EdgeInsets.all(18),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(
                        Icons.swap_horiz_rounded,
                        color: Color(0xFF10B981),
                        size: 22,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          AppI18n.instance.tPhrase('Stock Transfer'),
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: isDark
                                ? Colors.white
                                : const Color(0xFF10213D),
                          ),
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close_rounded),
                        onPressed: () => Navigator.pop(ctx),
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(
                          minWidth: 32,
                          minHeight: 32,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  FutureBuilder<List<dynamic>>(
                    future: Future.wait([whFuture, trfFuture]),
                    builder: (_, snap) {
                      if (snap.connectionState == ConnectionState.waiting) {
                        return const Padding(
                          padding: EdgeInsets.symmetric(vertical: 20),
                          child: Center(
                            child: CircularProgressIndicator(
                              color: Color(0xFF10B981),
                            ),
                          ),
                        );
                      }
                      final warehouses =
                          (snap.data?[0] as List<Map<String, dynamic>>?) ?? [];
                      final transfers =
                          (snap.data?[1] as List<Map<String, dynamic>>?) ?? [];
                      if (warehouses.length >= 2) {
                        fromId ??= warehouses[0]['id']?.toString();
                        toId ??= warehouses[1]['id']?.toString();
                      }
                      return Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (warehouses.length < 2)
                            Text(
                              'At least 2 warehouses are required for stock transfer (found ${warehouses.length}).',
                              style: TextStyle(
                                fontSize: 12.5,
                                color: isDark
                                    ? Colors.white70
                                    : Colors.grey.shade700,
                              ),
                            )
                          else ...[
                            DropdownButtonFormField<String>(
                              initialValue: fromId,
                              isExpanded: true,
                              decoration: InputDecoration(
                                labelText: AppI18n.instance.tPhrase('From Warehouse'),
                                isDense: true,
                                border: OutlineInputBorder(),
                              ),
                              items: warehouses
                                  .map(
                                    (wh) => DropdownMenuItem(
                                      value: wh['id']?.toString() ?? '',
                                      child: Text(
                                        wh['name']?.toString() ?? AppI18n.instance.tPhrase('Warehouse'),
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (v) => setState(() => fromId = v),
                            ),
                            const SizedBox(height: 10),
                            DropdownButtonFormField<String>(
                              initialValue: toId,
                              isExpanded: true,
                              decoration: InputDecoration(
                                labelText: AppI18n.instance.tPhrase('To Warehouse'),
                                isDense: true,
                                border: OutlineInputBorder(),
                              ),
                              items: warehouses
                                  .map(
                                    (wh) => DropdownMenuItem(
                                      value: wh['id']?.toString() ?? '',
                                      child: Text(
                                        wh['name']?.toString() ?? AppI18n.instance.tPhrase('Warehouse'),
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (v) => setState(() => toId = v),
                            ),
                            const SizedBox(height: 10),
                            if (w.allProducts.isNotEmpty)
                              DropdownButtonFormField<String>(
                                initialValue: productId,
                                isExpanded: true,
                                decoration: InputDecoration(
                                  labelText: AppI18n.instance.tPhrase('Product'),
                                  isDense: true,
                                  border: OutlineInputBorder(),
                                ),
                                items: w.allProducts
                                    .take(30)
                                    .map(
                                      (p) => DropdownMenuItem(
                                        value: p.id,
                                        child: Text(
                                          '${p.name} (${AppI18n.instance.tPhrase('Stock')}: ${p.stock})',
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                      ),
                                    )
                                    .toList(),
                                onChanged: (v) => setState(() => productId = v),
                              ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: TextField(
                                    controller: qtyCtrl,
                                    keyboardType: TextInputType.number,
                                    decoration: InputDecoration(
                                      labelText: AppI18n.instance.tPhrase('Qty'),
                                      isDense: true,
                                      border: OutlineInputBorder(),
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  flex: 2,
                                  child: TextField(
                                    controller: noteCtrl,
                                    decoration: InputDecoration(
                                      labelText: AppI18n.instance.tPhrase('Note'),
                                      isDense: true,
                                      border: OutlineInputBorder(),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                          if (transfers.isNotEmpty) ...[
                            const SizedBox(height: 12),
                            Text(
                              '${AppI18n.instance.tPhrase('Recent Transfers')} (${transfers.length})',
                              style: const TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 4),
                            ...transfers
                                .take(3)
                                .map(
                                  (t) => Text(
                                    '• ${t['transferNo'] ?? 'TRF'} — ${t['status'] ?? 'REQUESTED'}',
                                    style: TextStyle(
                                      fontSize: 11,
                                      color: isDark
                                          ? Colors.white60
                                          : Colors.grey.shade700,
                                    ),
                                  ),
                                ),
                          ],
                        ],
                      );
                    },
                  ),
                  const SizedBox(height: 14),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      TextButton(
                        onPressed: () => Navigator.pop(ctx),
                        child: Text(AppI18n.instance.tPhrase('Cancel')),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF10B981),
                          foregroundColor: Colors.white,
                        ),
                        onPressed:
                            (submitting ||
                                fromId == null ||
                                toId == null ||
                                fromId == toId ||
                                productId == null)
                            ? null
                            : () async {
                                final qty =
                                    int.tryParse(qtyCtrl.text.trim()) ?? 0;
                                if (qty <= 0) return;
                                setState(() => submitting = true);
                                final res = await ApiService.instance
                                    .createStockTransfer(
                                      fromWarehouseId: fromId!,
                                      toWarehouseId: toId!,
                                      items: [
                                        {'productId': productId, 'qty': qty},
                                      ],
                                      note: noteCtrl.text.trim(),
                                      businessType: 'wholesaler',
                                    );
                                if (!ctx.mounted) return;
                                setState(() => submitting = false);
                                Navigator.pop(ctx);
                                WholesalerFooterBar._snack(
                                  context,
                                  res != null
                                      ? 'Transfer ${res['transferNo'] ?? ''} initiated'
                                      : AppI18n.instance.tPhrase('Transfer failed (check warehouses/stock)'),
                                );
                              },
                        child: submitting
                            ? const SizedBox(
                                width: 14,
                                height: 14,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : Text(AppI18n.instance.tPhrase('Initiate Transfer')),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  static void _showReturns(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    final ordersFuture = ApiService.instance.fetchSalesOrders(
      businessType: 'wholesaler',
      limit: 15,
    );
    final reasonCtrl = TextEditingController();
    String? selectedSaleId;
    String? selectedOrderNo;
    bool submitting = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => Dialog(
          backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          insetPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 24,
          ),
          child: Container(
            width: 420,
            padding: const EdgeInsets.all(18),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(
                        Icons.replay_rounded,
                        color: Color(0xFFEF4444),
                        size: 22,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          AppI18n.instance.tPhrase('Returns & Damage'),
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: isDark
                                ? Colors.white
                                : const Color(0xFF10213D),
                          ),
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close_rounded),
                        onPressed: () => Navigator.pop(ctx),
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(
                          minWidth: 32,
                          minHeight: 32,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  FutureBuilder(
                    future: ordersFuture,
                    builder: (_, snap) {
                      if (snap.connectionState == ConnectionState.waiting) {
                        return const Padding(
                          padding: EdgeInsets.symmetric(vertical: 20),
                          child: Center(
                            child: CircularProgressIndicator(
                              color: Color(0xFFEF4444),
                            ),
                          ),
                        );
                      }
                      final orders = snap.data ?? [];
                      if (orders.isEmpty) {
                        return Padding(
                          padding: EdgeInsets.symmetric(vertical: 12),
                          child: Text(
                            AppI18n.instance.tPhrase('No recent wholesale invoices found to return.'),
                          ),
                        );
                      }
                      selectedSaleId ??= orders.first.id;
                      selectedOrderNo ??= orders.first.orderNo;
                      return Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          DropdownButtonFormField<String>(
                            initialValue: selectedSaleId,
                            isExpanded: true,
                            decoration: InputDecoration(
                              labelText: AppI18n.instance.tPhrase('Select Invoice / Order'),
                              isDense: true,
                              border: OutlineInputBorder(),
                            ),
                            items: orders
                                .map(
                                  (o) => DropdownMenuItem(
                                    value: o.id,
                                    child: Text(
                                      '${o.orderNo} • ${o.customerName} (${AppStrings.currency}${o.total.toStringAsFixed(0)})',
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                )
                                .toList(),
                            onChanged: (v) {
                              final match = orders
                                  .where((o) => o.id == v)
                                  .toList();
                              setState(() {
                                selectedSaleId = v;
                                selectedOrderNo = match.isNotEmpty
                                    ? match.first.orderNo
                                    : null;
                              });
                            },
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: reasonCtrl,
                            decoration: InputDecoration(
                              labelText: AppI18n.instance.tPhrase('Return / Damage Reason'),
                              hintText: AppI18n.instance.tPhrase('e.g. Damaged carton, wrong item'),
                              isDense: true,
                              border: OutlineInputBorder(),
                            ),
                          ),
                        ],
                      );
                    },
                  ),
                  const SizedBox(height: 14),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      TextButton(
                        onPressed: () => Navigator.pop(ctx),
                        child: Text(AppI18n.instance.tPhrase('Close')),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFFEF4444),
                          foregroundColor: Colors.white,
                        ),
                        onPressed: (submitting || selectedSaleId == null)
                            ? null
                            : () async {
                                setState(() => submitting = true);
                                final res = await ApiService.instance
                                    .createReturn(
                                      saleId: selectedSaleId!,
                                      returnReason:
                                          reasonCtrl.text.trim().isEmpty
                                          ? AppI18n.instance.tPhrase('POS Return')
                                          : reasonCtrl.text.trim(),
                                      businessType: 'wholesaler',
                                    );
                                if (!ctx.mounted) return;
                                setState(() => submitting = false);
                                Navigator.pop(ctx);
                                WholesalerFooterBar._snack(
                                  context,
                                  res != null
                                      ? 'Return processed for ${selectedOrderNo ?? selectedSaleId}'
                                      : AppI18n.instance.tPhrase('Could not process return (check permissions/status)'),
                                );
                              },
                        child: submitting
                            ? const SizedBox(
                                width: 14,
                                height: 14,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : Text(AppI18n.instance.tPhrase('Process Return')),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  static void _showExpense(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    final titleCtrl = TextEditingController();
    final amountCtrl = TextEditingController();
    final noteCtrl = TextEditingController();
    String method = 'CASH';
    bool saving = false;
    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => Dialog(
          backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          insetPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 24,
          ),
          child: Container(
            width: 400,
            padding: const EdgeInsets.all(18),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(
                        Icons.add_card_rounded,
                        color: Color(0xFFEC4899),
                        size: 22,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          AppI18n.instance.tPhrase('Add Expense'),
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: isDark
                                ? Colors.white
                                : const Color(0xFF10213D),
                          ),
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close_rounded),
                        onPressed: () => Navigator.pop(ctx),
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(
                          minWidth: 32,
                          minHeight: 32,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: titleCtrl,
                    decoration: InputDecoration(
                      labelText: AppI18n.instance.tPhrase('Expense Title / Reason *'),
                      hintText: AppI18n.instance.tPhrase('e.g. Loading Labor, Packaging'),
                      isDense: true,
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: amountCtrl,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    decoration: InputDecoration(
                      labelText: '${AppI18n.instance.tPhrase('Amount')} (${AppStrings.currency}) *',
                      hintText: '0.00',
                      isDense: true,
                      border: const OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: method,
                    decoration: InputDecoration(
                      labelText: AppI18n.instance.tPhrase('Payment Method'),
                      isDense: true,
                      border: OutlineInputBorder(),
                    ),
                    items: [
                      DropdownMenuItem(value: 'CASH', child: Text(AppI18n.instance.tPhrase('Cash'))),
                      DropdownMenuItem(value: 'BANK', child: Text(AppI18n.instance.tPhrase('Bank'))),
                      DropdownMenuItem(
                        value: 'MOBILE',
                        child: Text(AppI18n.instance.tPhrase('Mobile Banking')),
                      ),
                    ],
                    onChanged: (v) => setState(() => method = v ?? 'CASH'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: noteCtrl,
                    decoration: InputDecoration(
                      labelText: AppI18n.instance.tPhrase('Note (Optional)'),
                      isDense: true,
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      TextButton(
                        onPressed: () => Navigator.pop(ctx),
                        child: Text(AppI18n.instance.tPhrase('Cancel')),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFFEC4899),
                          foregroundColor: Colors.white,
                        ),
                        onPressed: saving
                            ? null
                            : () async {
                                final title = titleCtrl.text.trim();
                                final amt =
                                    double.tryParse(amountCtrl.text.trim()) ??
                                    0;
                                if (title.isEmpty || amt <= 0) {
                                  WholesalerFooterBar._snack(
                                    context,
                                    AppI18n.instance.tPhrase('Enter valid title and amount'),
                                  );
                                  return;
                                }
                                setState(() => saving = true);
                                final res = await ApiService.instance
                                    .createExpense(
                                      title: title,
                                      amount: amt,
                                      paymentMethod: method,
                                      note: noteCtrl.text.trim(),
                                      businessType: 'wholesaler',
                                    );
                                if (!ctx.mounted) return;
                                setState(() => saving = false);
                                Navigator.pop(ctx);
                                WholesalerFooterBar._snack(
                                  context,
                                  res != null
                                      ? 'Expense of ${AppStrings.currency}${amt.toStringAsFixed(0)} saved to database'
                                      : AppI18n.instance.tPhrase('Failed to save expense'),
                                );
                              },
                        child: saving
                            ? const SizedBox(
                                width: 14,
                                height: 14,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : Text(AppI18n.instance.tPhrase('Save Expense')),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  static void _showMoreOptions(
    BuildContext context,
    WholesalerProvider w,
    bool isDark,
  ) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: isDark ? const Color(0xFF1E1B4B) : Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        title: Text(
          AppI18n.instance.tPhrase('More Options'),
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w800,
            color: isDark ? Colors.white : const Color(0xFF10213D),
          ),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              dense: true,
              leading: const Icon(
                Icons.print_rounded,
                color: Color(0xFF4F46E5),
              ),
              title: Text(AppI18n.instance.tPhrase('Reprint / View Last Receipt')),
              onTap: () {
                Navigator.pop(ctx);
                showLiveSalesHistoryDialog(context, businessType: 'wholesaler');
              },
            ),
            ListTile(
              dense: true,
              leading: const Icon(
                Icons.refresh_rounded,
                color: Color(0xFFF59E0B),
              ),
              title: Text(AppI18n.instance.tPhrase('Sync Catalog, Stock & Customers')),
              onTap: () async {
                Navigator.pop(ctx);
                await Future.wait([
                  w.loadProducts(businessType: 'wholesaler'),
                  w.loadCustomers(businessType: 'wholesaler'),
                ]);
                if (context.mounted) {
                  WholesalerFooterBar._snack(
                    context,
                    AppI18n.instance.tPhrase('Catalog, stock & customers synced'),
                  );
                }
              },
            ),
          ],
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────
// QUICK ACTION CARD (Matching Screenshot 3x3 Grid)
// ─────────────────────────────────────────────────────────────────
class _QuickActionCard extends StatelessWidget {
  final IconData icon;
  final Color iconColor;
  final Color bgColor;
  final String title;
  final String subtitle;
  final bool isDark;
  final VoidCallback onTap;

  const _QuickActionCard({
    required this.icon,
    required this.iconColor,
    required this.bgColor,
    required this.title,
    required this.subtitle,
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
        borderRadius: BorderRadius.circular(16),
        child: Container(
          decoration: BoxDecoration(
            color: isDark ? WholesalerColors.cardBg(isDark) : Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: isDark
                  ? WholesalerColors.border(isDark)
                  : const Color(0xFFE2E8F0),
              width: 1,
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.02),
                blurRadius: 6,
                offset: const Offset(0, 2),
              ),
            ],
          ),
          padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 6),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  color: bgColor,
                  borderRadius: BorderRadius.circular(11),
                ),
                child: Center(child: Icon(icon, color: iconColor, size: 20)),
              ),
              const SizedBox(height: 7),
              Text(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: isDark ? Colors.white : const Color(0xFF1E293B),
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 2),
              Text(
                subtitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w500,
                  color: isDark
                      ? const Color(0xFF94A3B8)
                      : const Color(0xFF64748B),
                ),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────
// INFO ROW (Matching Screenshot Order & Warehouse Info Card)
// ─────────────────────────────────────────────────────────────────
class _InfoRow extends StatelessWidget {
  final IconData icon;
  final Color iconColor;
  final Color bgColor;
  final String label;
  final String value;
  final bool isDark;
  final VoidCallback onTap;

  const _InfoRow({
    required this.icon,
    required this.iconColor,
    required this.bgColor,
    required this.label,
    required this.value,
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
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: Row(
            children: [
              Container(
                width: 28,
                height: 28,
                decoration: BoxDecoration(
                  color: isDark ? iconColor.withValues(alpha: 0.18) : bgColor,
                  borderRadius: BorderRadius.circular(7),
                ),
                child: Center(child: Icon(icon, size: 16, color: iconColor)),
              ),
              const SizedBox(width: 12),
              Text(
                label,
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  color: isDark
                      ? const Color(0xFF94A3B8)
                      : const Color(0xFF64748B),
                ),
              ),
              const Spacer(),
              Text(
                value,
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  color: isDark ? Colors.white : const Color(0xFF1E293B),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
