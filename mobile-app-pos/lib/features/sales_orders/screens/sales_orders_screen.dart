import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../core/localization/app_strings.dart';
import '../../../core/models/sales_order_model.dart';
import '../../../core/providers/app_provider.dart';
import '../../../core/services/api_service.dart';
import '../../../core/services/thermal_printer_service.dart';
import '../../../core/utils/number_utils.dart';
import '../../../core/widgets/app_bottom_nav.dart';
import '../../../core/widgets/fullscreen_button.dart';
import '../../profile/screens/profile_view.dart';
import '../../restaurant_pos/screens/pos_screen.dart';
import '../../pharmacy_pos/screens/pharmacy_pos_screen.dart';
import '../../grocery_pos/screens/grocery_pos_screen.dart';
import '../../wholesaler_pos/screens/wholesaler_pos_screen.dart';
import '../../retail_pos/screens/retail_pos_screen.dart';
import '../utils/sales_orders_export.dart';
import '../../../core/localization/app_i18n.dart';

class BusinessSalesOrdersScreen extends StatefulWidget {
  final String businessType;

  const BusinessSalesOrdersScreen({super.key, required this.businessType});

  @override
  State<BusinessSalesOrdersScreen> createState() =>
      _BusinessSalesOrdersScreenState();
}

class _BusinessSalesOrdersScreenState extends State<BusinessSalesOrdersScreen> {
  int _navTabIndex = 0;
  String _selectedStatus = 'ALL';
  String _searchQuery = '';
  final TextEditingController _searchCtrl = TextEditingController();
  final ScrollController _scrollCtrl = ScrollController();
  Timer? _searchDebounce;
  bool _isLoading = false;
  List<SalesOrder> _orders = [];

  int _currentPage = 1;
  int _pageSize = 15;
  int _totalOrders = 0;
  int _totalPages = 1;
  double _totalVolume = 0.0;
  int _todayOrders = 0;
  int _completedCount = 0;
  int _pendingCount = 0;

  @override
  void initState() {
    super.initState();
    _loadOrders(resetPage: true);
  }

  @override
  void didUpdateWidget(covariant BusinessSalesOrdersScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.businessType != widget.businessType) {
      _loadOrders(resetPage: true);
    }
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _searchCtrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  void _onSearchChanged(String val) {
    setState(() => _searchQuery = val);
    _searchDebounce?.cancel();
    _searchDebounce = Timer(const Duration(milliseconds: 300), () {
      if (mounted) _loadOrders(resetPage: true);
    });
  }

  Future<void> _loadOrders({int? page, bool resetPage = false}) async {
    final targetPage = resetPage ? 1 : (page ?? _currentPage);
    setState(() {
      _currentPage = targetPage;
      _isLoading = true;
    });
    try {
      final result = await ApiService.instance.fetchSalesOrdersPage(
        businessType: widget.businessType,
        search: _searchQuery,
        status: _selectedStatus,
        page: targetPage,
        limit: _pageSize,
      );
      if (mounted) {
        setState(() {
          _orders = result.orders;
          _currentPage = result.page;
          _totalOrders = result.total;
          _totalPages = result.totalPages;
          _totalVolume = result.totalVolume;
          _todayOrders = result.todayOrders;
          _completedCount = result.completedCount;
          _pendingCount = result.pendingCount;
          _isLoading = false;
        });
        if (page != null && _scrollCtrl.hasClients) {
          _scrollCtrl.animateTo(
            0,
            duration: const Duration(milliseconds: 260),
            curve: Curves.easeOut,
          );
        }
      }
    } catch (_) {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  // ── CSV EXPORT ──
  Future<void> _exportOrdersCsv(BuildContext context, String locale) async {
    if (_orders.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            AppStrings.phrase('No sales orders available to export', locale),
          ),
          backgroundColor: const Color(0xFFEF4444),
        ),
      );
      return;
    }

    final headers = [
      'Order No',
      'Source',
      'Customer',
      'Phone',
      'Total (Tk)',
      'Paid (Tk)',
      'Due (Tk)',
      'Status',
      'Date',
      'Time',
    ];

    final rows = _orders.map((o) {
      final dateStr =
          '${o.orderDate.year}-${o.orderDate.month.toString().padLeft(2, '0')}-${o.orderDate.day.toString().padLeft(2, '0')}';
      final timeStr =
          '${o.orderDate.hour.toString().padLeft(2, '0')}:${o.orderDate.minute.toString().padLeft(2, '0')}';
      return [
        '"${o.orderNo}"',
        '"${o.source}"',
        '"${o.customerName.replaceAll('"', '""')}"',
        '"${o.customerPhone}"',
        o.total.toStringAsFixed(2),
        o.paidTotal.toStringAsFixed(2),
        o.dueTotal.toStringAsFixed(2),
        o.status,
        '"$dateStr"',
        '"$timeStr"',
      ];
    });

    final csvContent =
        '${headers.join(',')}\n${rows.map((r) => r.join(',')).join('\n')}';
    final fileName =
        'sales_orders_${DateTime.now().toIso8601String().substring(0, 10)}.csv';

    final exportedTarget = await exportCsvFile(csvContent, fileName);
    if (!context.mounted) return;

    final exportMsg = exportedTarget == 'clipboard'
        ? AppStrings.phrase('CSV copied to clipboard', locale)
        : AppStrings.get(
            'orders.csv_exported',
            locale,
            params: {'target': exportedTarget},
          );

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(
              Icons.check_circle_rounded,
              color: Colors.white,
              size: 20,
            ),
            const SizedBox(width: 10),
            Expanded(child: Text(exportMsg)),
          ],
        ),
        backgroundColor: const Color(0xFF10B981),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        duration: const Duration(seconds: 3),
      ),
    );
  }

  // ── THEME PALETTE FOR CURRENT BUSINESS ──────────────────────────────────
  _BusinessTheme _getTheme(String biz) {
    switch (biz.toLowerCase()) {
      case 'restaurant':
        return const _BusinessTheme(
          primary: Color(0xFFFF6D00),
          dark: Color(0xFFE65100),
          icon: Icons.restaurant_rounded,
          titleKey: 'orders.biz_restaurant_title',
          subtitleKey: 'orders.biz_restaurant_subtitle',
        );
      case 'pharmacy':
        return const _BusinessTheme(
          primary: Color(0xFF00897B),
          dark: Color(0xFF004D40),
          icon: Icons.local_pharmacy_rounded,
          titleKey: 'orders.biz_pharmacy_title',
          subtitleKey: 'orders.biz_pharmacy_subtitle',
        );
      case 'grocery':
        return const _BusinessTheme(
          primary: Color(0xFF22C55E),
          dark: Color(0xFF16A34A),
          icon: Icons.local_grocery_store_rounded,
          titleKey: 'orders.biz_grocery_title',
          subtitleKey: 'orders.biz_grocery_subtitle',
        );
      case 'wholesale':
      case 'wholesaler':
        return const _BusinessTheme(
          primary: Color(0xFF4F46E5),
          dark: Color(0xFF3730A3),
          icon: Icons.inventory_2_rounded,
          titleKey: 'orders.biz_wholesale_title',
          subtitleKey: 'orders.biz_wholesale_subtitle',
        );
      case 'retail':
      default:
        return const _BusinessTheme(
          primary: Color(0xFFC62828),
          dark: Color(0xFF8B5CF6),
          icon: Icons.shopping_bag_rounded,
          titleKey: 'orders.biz_retail_title',
          subtitleKey: 'orders.biz_retail_subtitle',
        );
    }
  }

  Future<void> _openPosScreen(BuildContext context) async {
    Widget target;
    switch (widget.businessType.toLowerCase()) {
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

    await Navigator.push(context, MaterialPageRoute(builder: (_) => target));
    if (mounted) {
      _loadOrders(resetPage: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final appProvider = context.watch<AppProvider>();
    final isDark = appProvider.isDarkMode;
    final locale = appProvider.locale;
    final user = appProvider.currentUser;
    final bizTheme = _getTheme(widget.businessType);

    final width = MediaQuery.of(context).size.width;
    final isMobile = width < 860;

    final bgColor = isDark ? const Color(0xFF0B0A0D) : const Color(0xFFF8FAFC);
    final cardBg = isDark ? const Color(0xFF16151A) : Colors.white;
    final borderColor = isDark
        ? const Color(0xFF27262D)
        : const Color(0xFFE2E8F0);
    final textPrimary = isDark ? Colors.white : const Color(0xFF0F172A);
    final textSecondary = isDark
        ? const Color(0xFF94A3B8)
        : const Color(0xFF64748B);

    // KPI Metrics calculation (overall totals from backend pagination)
    final totalOrdersCount = _totalOrders > 0 ? _totalOrders : _orders.length;
    final todayOrdersCount = _totalOrders > 0
        ? _todayOrders
        : _orders.where((o) => o.isToday).length;
    final totalVolume = _totalVolume > 0
        ? _totalVolume
        : _orders.fold<double>(0, (sum, o) => sum + o.total);
    final completedCount = _totalOrders > 0
        ? _completedCount
        : _orders
            .where(
              (o) =>
                  o.status == 'COMPLETED' ||
                  o.status == 'CONFIRMED' ||
                  o.status == 'PAID' ||
                  o.status == 'DELIVERED',
            )
            .length;
    final pendingCount = _totalOrders > 0
        ? _pendingCount
        : _orders
            .where(
              (o) =>
                  o.status == 'PENDING' ||
                  o.status == 'PICKING' ||
                  o.status == 'STOCK_RESERVED',
            )
            .length;

    return Scaffold(
      backgroundColor: bgColor,
      body: IndexedStack(
        index: _navTabIndex,
        children: [
          SafeArea(
            child: LayoutBuilder(
          builder: (context, constraints) {
            if (constraints.maxHeight < 200 || constraints.maxWidth < 200) {
              return const SizedBox.shrink();
            }
            return Column(
              children: [
                // ── TOP HEADER ──
                _buildTopHeader(
                  context: context,
                  user: user,
                  appProvider: appProvider,
                  bizTheme: bizTheme,
                  locale: locale,
                  isDark: isDark,
                  isMobile: isMobile,
                  cardBg: cardBg,
                  borderColor: borderColor,
                  textPrimary: textPrimary,
                  textSecondary: textSecondary,
                ),

                // ── BODY ──
                Expanded(
                  child: RefreshIndicator(
                    color: bizTheme.primary,
                    backgroundColor: cardBg,
                    onRefresh: () async => _loadOrders(),
                    child: SingleChildScrollView(
                      controller: _scrollCtrl,
                      physics: const AlwaysScrollableScrollPhysics(
                        parent: BouncingScrollPhysics(),
                      ),
                      padding: EdgeInsets.symmetric(
                        horizontal: isMobile ? 12 : 28,
                        vertical: isMobile ? 12 : 18,
                      ),
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 1800),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              // ── BREADCRUMB / ACTION ROW ──
                              _buildBreadcrumbAndActions(
                                context: context,
                                locale: locale,
                                isDark: isDark,
                                isMobile: isMobile,
                                textPrimary: textPrimary,
                                textSecondary: textSecondary,
                                bizTheme: bizTheme,
                                borderColor: borderColor,
                                cardBg: cardBg,
                              ),
                              SizedBox(height: isMobile ? 12 : 18),

                              // ── KPI METRICS BAR (5 CARDS WITH TOTAL & TODAY) ──
                              _OrdersKpiBar(
                                totalOrders: totalOrdersCount,
                                todayOrders: todayOrdersCount,
                                totalVolume: totalVolume,
                                completedCount: completedCount,
                                pendingCount: pendingCount,
                                locale: locale,
                                isDark: isDark,
                                isMobile: isMobile,
                                cardBg: cardBg,
                                borderColor: borderColor,
                                textPrimary: textPrimary,
                                textSecondary: textSecondary,
                                accentColor: bizTheme.primary,
                              ),
                              SizedBox(height: isMobile ? 12 : 16),

                              // ── SEARCH & STATUS FILTER BAR ──
                              _FilterSearchBar(
                                searchCtrl: _searchCtrl,
                                selectedStatus: _selectedStatus,
                                onSearch: _onSearchChanged,
                                onStatusChanged: (val) {
                                  setState(() => _selectedStatus = val);
                                  _loadOrders(resetPage: true);
                                },
                                onRefresh: () => _loadOrders(),
                                locale: locale,
                                isDark: isDark,
                                isMobile: isMobile,
                                cardBg: cardBg,
                                borderColor: borderColor,
                                textPrimary: textPrimary,
                                textSecondary: textSecondary,
                                accentColor: bizTheme.primary,
                              ),
                              SizedBox(height: isMobile ? 12 : 16),

                              // ── ORDERS DATA TABLE / CARD LIST ──
                              if (_isLoading)
                                Padding(
                                  padding: const EdgeInsets.symmetric(
                                    vertical: 40,
                                  ),
                                  child: Center(
                                    child: Column(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        CircularProgressIndicator(
                                          color: bizTheme.primary,
                                          strokeWidth: 3,
                                        ),
                                        const SizedBox(height: 12),
                                        Text(
                                          AppStrings.phrase('Loading sales orders...', locale),
                                          style: TextStyle(
                                            color: textSecondary,
                                            fontSize: 12,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                )
                              else if (_orders.isEmpty)
                                _EmptyOrdersView(
                                  locale: locale,
                                  isDark: isDark,
                                  cardBg: cardBg,
                                  borderColor: borderColor,
                                  textPrimary: textPrimary,
                                  textSecondary: textSecondary,
                                  onOpenPos: () => _openPosScreen(context),
                                )
                              else if (isMobile)
                                _OrdersCardList(
                                  orders: _orders,
                                  locale: locale,
                                  isDark: isDark,
                                  cardBg: cardBg,
                                  borderColor: borderColor,
                                  textPrimary: textPrimary,
                                  textSecondary: textSecondary,
                                  accentColor: bizTheme.primary,
                                  onViewDetails: (order) =>
                                      _showOrderDetailsModal(
                                        context,
                                        order,
                                        bizTheme,
                                      ),
                                  onPrintReceipt: (order) =>
                                      _showReceiptPrintModal(
                                        context,
                                        order,
                                        bizTheme,
                                      ),
                                )
                              else
                                _OrdersTableView(
                                  orders: _orders,
                                  locale: locale,
                                  isDark: isDark,
                                  cardBg: cardBg,
                                  borderColor: borderColor,
                                  textPrimary: textPrimary,
                                  textSecondary: textSecondary,
                                  accentColor: bizTheme.primary,
                                  onViewDetails: (order) =>
                                      _showOrderDetailsModal(
                                        context,
                                        order,
                                        bizTheme,
                                      ),
                                  onPrintReceipt: (order) =>
                                      _showReceiptPrintModal(
                                        context,
                                        order,
                                        bizTheme,
                                      ),
                                ),
                              if (!_isLoading &&
                                  (_orders.isNotEmpty || _totalOrders > 0)) ...[
                                const SizedBox(height: 14),
                                _OrdersPaginationBar(
                                  currentPage: _currentPage,
                                  totalPages: _totalPages,
                                  pageSize: _pageSize,
                                  totalItems: _totalOrders,
                                  visibleCount: _orders.length,
                                  locale: locale,
                                  isDark: isDark,
                                  isMobile: isMobile,
                                  cardBg: cardBg,
                                  borderColor: borderColor,
                                  textPrimary: textPrimary,
                                  textSecondary: textSecondary,
                                  accentColor: bizTheme.primary,
                                  onPageChanged: (p) => _loadOrders(page: p),
                                  onPageSizeChanged: (size) {
                                    setState(() => _pageSize = size);
                                    _loadOrders(resetPage: true);
                                  },
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            );
          },
        ),
          ),
          ProfileView(
            accentColor: bizTheme.primary,
            onLaunchPos: () => _openPosScreen(context),
          ),
        ],
      ),
      bottomNavigationBar: AppBottomNav(
        currentTab: _navTabIndex == 0 ? AppNavTab.home : AppNavTab.profile,
        accentColor: bizTheme.primary,
        onHomeTap: () => setState(() => _navTabIndex = 0),
        onPosTap: () => _openPosScreen(context),
        onProfileTap: () => setState(() => _navTabIndex = 1),
      ),
    );
  }

  // ── TOP HEADER ──
  Widget _buildTopHeader({
    required BuildContext context,
    required dynamic user,
    required AppProvider appProvider,
    required _BusinessTheme bizTheme,
    required String locale,
    required bool isDark,
    required bool isMobile,
    required Color cardBg,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: isMobile ? 12 : 24,
        vertical: isMobile ? 8 : 12,
      ),
      decoration: BoxDecoration(
        color: cardBg,
        border: Border(bottom: BorderSide(color: borderColor)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.35 : 0.03),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          // Back button on web/desktop view (only shown if there is a previous route)
          if (!isMobile && (ModalRoute.of(context)?.canPop ?? false)) ...[
            Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: () {
                  if (Navigator.of(context).canPop()) {
                    Navigator.of(context).pop();
                  } else {
                    Navigator.of(context).maybePop();
                  }
                },
                borderRadius: BorderRadius.circular(8),
                child: Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(
                    color: isDark ? const Color(0xFF1E1D24) : Colors.white,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: borderColor),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(
                          alpha: isDark ? 0.2 : 0.04,
                        ),
                        blurRadius: 4,
                        offset: const Offset(0, 1),
                      ),
                    ],
                  ),
                  child: Icon(
                    Icons.arrow_back_rounded,
                    size: 20,
                    color: textPrimary,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
          ],

          // Brand Icon Badge
          Container(
            padding: EdgeInsets.all(isMobile ? 3 : 4),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [bizTheme.primary, bizTheme.dark],
              ),
              borderRadius: BorderRadius.circular(10),
              boxShadow: [
                BoxShadow(
                  color: bizTheme.primary.withValues(alpha: 0.3),
                  blurRadius: 6,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: Image.asset(
              'assets/icon/Glossy 3D Shopping Cart Logo.png',
              width: isMobile ? 28 : 34,
              height: isMobile ? 28 : 34,
              fit: BoxFit.contain,
            ),
          ),
          const SizedBox(width: 10),

          // Business Titles
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  (user?.tenantName ?? '').toString().trim().isNotEmpty
                      ? user!.tenantName.toString().trim()
                      : AppStrings.get(bizTheme.titleKey, locale),
                  style: TextStyle(
                    fontSize: isMobile ? 14.5 : 17,
                    fontWeight: FontWeight.w900,
                    color: textPrimary,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  AppStrings.phrase('Sales Orders Register', locale),
                  style: TextStyle(
                    fontSize: isMobile ? 10.5 : 11.5,
                    color: bizTheme.primary,
                    fontWeight: FontWeight.w700,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),

          const SizedBox(width: 8),

          // Fullscreen Button (desktop only)
          if (!isMobile) ...[
            Container(
              height: 36,
              width: 36,
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(9),
                border: Border.all(color: borderColor),
              ),
              child: FullscreenButton(
                iconColor: textSecondary,
                iconSize: 18,
                padding: const EdgeInsets.all(6),
                borderRadius: BorderRadius.circular(9),
              ),
            ),
            const SizedBox(width: 6),
          ],

          // ── THEME TOGGLE (IN SLEEK MATCHING CONTAINER) ──
          Container(
            height: isMobile ? 34 : 36,
            width: isMobile ? 34 : 36,
            decoration: BoxDecoration(
              color: cardBg,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: borderColor),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.03),
                  blurRadius: 4,
                  offset: const Offset(0, 1),
                ),
              ],
            ),
            child: IconButton(
              icon: Icon(
                isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
                color: isDark ? const Color(0xFFFBBF24) : textSecondary,
                size: isMobile ? 18 : 19,
              ),
              padding: EdgeInsets.zero,
              onPressed: () => appProvider.toggleTheme(),
              tooltip: AppStrings.get(
                isDark ? 'light_mode' : 'dark_mode',
                locale,
              ),
            ),
          ),

          const SizedBox(width: 8),

          // ── NOTIFICATION BELL BUTTON ──
          Builder(
            builder: (ctx) {
              final pendingAlerts = _orders
                  .where(
                    (o) =>
                        o.status == 'PENDING' ||
                        o.status == 'PICKING' ||
                        o.status == 'STOCK_RESERVED' ||
                        o.isToday,
                  )
                  .toList();
              final hasUnread = pendingAlerts.isNotEmpty;
              return Container(
                height: isMobile ? 34 : 36,
                width: isMobile ? 34 : 36,
                decoration: BoxDecoration(
                  color: cardBg,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: borderColor),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(
                        alpha: isDark ? 0.2 : 0.03,
                      ),
                      blurRadius: 4,
                      offset: const Offset(0, 1),
                    ),
                  ],
                ),
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Center(
                      child: IconButton(
                        icon: Icon(
                          hasUnread
                              ? Icons.notifications_active_outlined
                              : Icons.notifications_none_rounded,
                          color: hasUnread ? bizTheme.primary : textSecondary,
                          size: isMobile ? 19 : 20,
                        ),
                        padding: EdgeInsets.zero,
                        tooltip: AppStrings.phrase('Notifications', locale),
                        onPressed: () => _showNotificationsSheet(
                          context: context,
                          locale: locale,
                          isDark: isDark,
                          cardBg: cardBg,
                          borderColor: borderColor,
                          textPrimary: textPrimary,
                          textSecondary: textSecondary,
                          bizTheme: bizTheme,
                        ),
                      ),
                    ),
                    if (hasUnread)
                      Positioned(
                        top: 5,
                        right: 6,
                        child: Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: const Color(0xFFEF4444),
                            shape: BoxShape.circle,
                            border: Border.all(color: cardBg, width: 1.4),
                          ),
                        ),
                      ),
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  void _showNotificationsSheet({
    required BuildContext context,
    required String locale,
    required bool isDark,
    required Color cardBg,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
    required _BusinessTheme bizTheme,
  }) {
    final recentAlerts = _orders.take(8).toList();
    showModalBottomSheet(
      context: context,
      backgroundColor: cardBg,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 38,
                  height: 4,
                  decoration: BoxDecoration(
                    color: borderColor,
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      Icon(
                        Icons.notifications_rounded,
                        color: bizTheme.primary,
                        size: 20,
                      ),
                      const SizedBox(width: 8),
                      Text(
                        AppStrings.phrase('Notifications', locale),
                        style: TextStyle(
                          fontSize: 16.5,
                          fontWeight: FontWeight.w900,
                          color: textPrimary,
                        ),
                      ),
                    ],
                  ),
                  TextButton(
                    onPressed: () {
                      Navigator.pop(ctx);
                      _loadOrders();
                    },
                    child: Text(
                      AppStrings.phrase('Refresh', locale),
                      style: TextStyle(
                        color: bizTheme.primary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              Divider(color: borderColor, height: 18),
              if (recentAlerts.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 28),
                  child: Center(
                    child: Column(
                      children: [
                        Icon(
                          Icons.notifications_off_outlined,
                          size: 36,
                          color: textSecondary.withValues(alpha: 0.6),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          AppStrings.phrase('No new notifications', locale),
                          style: TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                            color: textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                )
              else
                ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 360),
                  child: ListView.separated(
                    shrinkWrap: true,
                    itemCount: recentAlerts.length,
                    separatorBuilder: (_, _) =>
                        Divider(color: borderColor, height: 1),
                    itemBuilder: (_, i) {
                      final o = recentAlerts[i];
                      final timeStr = DateFormat('hh:mm a').format(o.orderDate);
                      return ListTile(
                        onTap: () {
                          Navigator.pop(ctx);
                          _showOrderDetailsModal(context, o, bizTheme);
                        },
                        contentPadding: const EdgeInsets.symmetric(vertical: 4),
                        leading: Container(
                          width: 38,
                          height: 38,
                          decoration: BoxDecoration(
                            color: bizTheme.primary.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(11),
                          ),
                          child: Icon(
                            Icons.receipt_long_rounded,
                            color: bizTheme.primary,
                            size: 18,
                          ),
                        ),
                        title: Text(
                          '${o.orderNo} · ${o.customerName}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w800,
                            color: textPrimary,
                          ),
                        ),
                        subtitle: Text(
                          '${o.status} · $timeStr',
                          style: TextStyle(
                            fontSize: 11.5,
                            color: textSecondary,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                        trailing: Text(
                          '${AppStrings.currency}${NumberUtils.toLocalized(o.total.toStringAsFixed(0), locale)}',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w900,
                            color: bizTheme.primary,
                          ),
                        ),
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  // ── BREADCRUMB & HEADER ACTIONS ROW ──
  Widget _buildBreadcrumbAndActions({
    required BuildContext context,
    required String locale,
    required bool isDark,
    required bool isMobile,
    required Color textPrimary,
    required Color textSecondary,
    required _BusinessTheme bizTheme,
    required Color borderColor,
    required Color cardBg,
  }) {
    if (isMobile) {
      // Sleek mobile view action header
      return Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(
            child: Row(
              children: [
                Flexible(
                  child: Text(
                    AppStrings.phrase('Orders List', locale),
                    style: TextStyle(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w900,
                      color: textPrimary,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 7,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: bizTheme.primary.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    NumberUtils.formatNumber(
                      _totalOrders > 0 ? _totalOrders : _orders.length,
                      locale,
                    ),
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                      color: bizTheme.primary,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Row(
            children: [
              // Modern Mobile Export CSV Button
              Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap: () => _exportOrdersCsv(context, locale),
                  borderRadius: BorderRadius.circular(9),
                  child: Ink(
                    height: 32,
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    decoration: BoxDecoration(
                      color: cardBg,
                      borderRadius: BorderRadius.circular(9),
                      border: Border.all(color: borderColor, width: 1.2),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(
                            alpha: isDark ? 0.2 : 0.03,
                          ),
                          blurRadius: 4,
                          offset: const Offset(0, 1),
                        ),
                      ],
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.download_rounded,
                          size: 15,
                          color: bizTheme.primary,
                        ),
                        const SizedBox(width: 5),
                        Text(
                          AppStrings.phrase('Export CSV', locale),
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w800,
                            color: textPrimary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 6),
              // Modern Mobile Refresh Button
              Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap: _loadOrders,
                  borderRadius: BorderRadius.circular(9),
                  child: Ink(
                    height: 32,
                    width: 32,
                    decoration: BoxDecoration(
                      color: cardBg,
                      borderRadius: BorderRadius.circular(9),
                      border: Border.all(color: borderColor, width: 1.2),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(
                            alpha: isDark ? 0.2 : 0.03,
                          ),
                          blurRadius: 4,
                          offset: const Offset(0, 1),
                        ),
                      ],
                    ),
                    child: Icon(
                      Icons.refresh_rounded,
                      size: 16,
                      color: textSecondary,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ],
      );
    }

    // Desktop Breadcrumbs
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Row(
          children: [
            Icon(Icons.home_outlined, size: 16, color: textSecondary),
            const SizedBox(width: 6),
            Text(
              AppStrings.get('nav.home', locale),
              style: TextStyle(
                fontSize: 12.5,
                color: textSecondary,
                fontWeight: FontWeight.w500,
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6),
              child: Text(
                '/',
                style: TextStyle(
                  fontSize: 12,
                  color: textSecondary.withValues(alpha: 0.5),
                ),
              ),
            ),
            Text(
              AppStrings.phrase('Sales', locale),
              style: TextStyle(
                fontSize: 12.5,
                color: textSecondary,
                fontWeight: FontWeight.w500,
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6),
              child: Text(
                '/',
                style: TextStyle(
                  fontSize: 12,
                  color: textSecondary.withValues(alpha: 0.5),
                ),
              ),
            ),
            Text(
              AppStrings.phrase('Orders', locale),
              style: TextStyle(
                fontSize: 12.5,
                color: textPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
        Row(
          children: [
            // Modern Desktop Export CSV Button
            Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: () => _exportOrdersCsv(context, locale),
                borderRadius: BorderRadius.circular(9),
                child: Ink(
                  height: 36,
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(9),
                    border: Border.all(color: borderColor, width: 1.2),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(
                          alpha: isDark ? 0.2 : 0.03,
                        ),
                        blurRadius: 4,
                        offset: const Offset(0, 1.5),
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.download_rounded,
                        size: 16,
                        color: bizTheme.primary,
                      ),
                      const SizedBox(width: 7),
                      Text(
                        AppStrings.phrase('Export CSV', locale),
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w800,
                          color: textPrimary,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(width: 8),
            // Modern Desktop Refresh Button
            Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: _loadOrders,
                borderRadius: BorderRadius.circular(9),
                child: Ink(
                  height: 36,
                  width: 36,
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(9),
                    border: Border.all(color: borderColor, width: 1.2),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(
                          alpha: isDark ? 0.2 : 0.03,
                        ),
                        blurRadius: 4,
                        offset: const Offset(0, 1.5),
                      ),
                    ],
                  ),
                  child: Icon(
                    Icons.refresh_rounded,
                    size: 18,
                    color: textSecondary,
                  ),
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }

  // ── ORDER DETAILS MODAL ──
  void _showOrderDetailsModal(
    BuildContext context,
    SalesOrder order,
    _BusinessTheme biz,
  ) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final locale = context.read<AppProvider>().locale;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return Container(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.of(ctx).size.height * 0.88,
            maxWidth: 720,
          ),
          margin: const EdgeInsets.symmetric(horizontal: 14, vertical: 20),
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF1E1D22) : Colors.white,
            borderRadius: BorderRadius.circular(20),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.35),
                blurRadius: 28,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Header
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: biz.primary.withValues(alpha: 0.08),
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(20),
                  ),
                  border: Border(
                    bottom: BorderSide(
                      color: isDark
                          ? const Color(0xFF2C2B30)
                          : const Color(0xFFE2E8F0),
                    ),
                  ),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(9),
                          decoration: BoxDecoration(
                            color: biz.primary.withValues(alpha: 0.15),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Icon(
                            Icons.receipt_rounded,
                            color: biz.primary,
                            size: 20,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              order.orderNo,
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w900,
                                color: biz.primary,
                              ),
                            ),
                            Text(
                              '${order.source} • ${order.orderDate.day.toString().padLeft(2, '0')}/${order.orderDate.month.toString().padLeft(2, '0')}/${order.orderDate.year} ${order.orderDate.hour.toString().padLeft(2, '0')}:${order.orderDate.minute.toString().padLeft(2, '0')}',
                              style: const TextStyle(
                                fontSize: 11,
                                color: Colors.grey,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded),
                      onPressed: () => Navigator.pop(ctx),
                    ),
                  ],
                ),
              ),

              // Scrollable Details
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Customer and Payment summary
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: (isDark ? Colors.white : Colors.black)
                              .withValues(alpha: 0.03),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: isDark
                                ? const Color(0xFF2C2B30)
                                : const Color(0xFFE2E8F0),
                          ),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  AppStrings.phrase('Customer Info', locale),
                                  style: const TextStyle(
                                    fontSize: 10.5,
                                    color: Colors.grey,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  order.customerName,
                                  style: const TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                                if (order.customerPhone.isNotEmpty) ...[
                                  const SizedBox(height: 2),
                                  Text(
                                    order.customerPhone,
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      color: Colors.grey,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                Text(
                                  AppStrings.phrase('Payment & Status', locale),
                                  style: const TextStyle(
                                    fontSize: 10.5,
                                    color: Colors.grey,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 7,
                                    vertical: 3,
                                  ),
                                  decoration: BoxDecoration(
                                    color:
                                        (order.paymentStatus == 'PAID'
                                                ? Colors.green
                                                : Colors.orange)
                                            .withValues(alpha: 0.15),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    '${order.paymentStatus} (${order.paymentMethod})',
                                    style: TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w800,
                                      color: order.paymentStatus == 'PAID'
                                          ? Colors.green
                                          : Colors.orange,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Items list header
                      Text(
                        AppStrings.phrase('Ordered Line Items', locale),
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                      const SizedBox(height: 8),

                      // Table of items
                      Container(
                        decoration: BoxDecoration(
                          border: Border.all(
                            color: isDark
                                ? const Color(0xFF2C2B30)
                                : const Color(0xFFE2E8F0),
                          ),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Column(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 8,
                              ),
                              decoration: BoxDecoration(
                                color: (isDark ? Colors.white : Colors.black)
                                    .withValues(alpha: 0.04),
                                borderRadius: const BorderRadius.vertical(
                                  top: Radius.circular(10),
                                ),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    flex: 3,
                                    child: Text(
                                      AppStrings.phrase('Item', locale),
                                      style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                        color: Colors.grey,
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: Text(
                                      AppStrings.phrase('Qty', locale),
                                      textAlign: TextAlign.center,
                                      style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                        color: Colors.grey,
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: Text(
                                      AppStrings.phrase('Rate', locale),
                                      textAlign: TextAlign.right,
                                      style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                        color: Colors.grey,
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: Text(
                                      AppStrings.phrase('Total', locale),
                                      textAlign: TextAlign.right,
                                      style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                        color: Colors.grey,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            ...order.items.map((item) {
                              return Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 8,
                                ),
                                child: Row(
                                  children: [
                                    Expanded(
                                      flex: 3,
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            item.name,
                                            style: const TextStyle(
                                              fontSize: 12,
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                          Text(
                                            'SKU: ${item.sku}',
                                            style: const TextStyle(
                                              fontSize: 10,
                                              color: Colors.grey,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    Expanded(
                                      child: Text(
                                        NumberUtils.formatNumber(
                                          item.qty,
                                          locale,
                                        ),
                                        textAlign: TextAlign.center,
                                        style: const TextStyle(
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                    Expanded(
                                      child: Text(
                                        NumberUtils.formatCurrency(
                                          item.unitPrice,
                                          locale,
                                        ),
                                        textAlign: TextAlign.right,
                                        style: const TextStyle(
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                    Expanded(
                                      child: Text(
                                        NumberUtils.formatCurrency(
                                          item.lineTotal,
                                          locale,
                                        ),
                                        textAlign: TextAlign.right,
                                        style: const TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              );
                            }),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Calculations Breakdown
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: (isDark ? Colors.white : Colors.black)
                              .withValues(alpha: 0.02),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(
                            color: isDark
                                ? const Color(0xFF2C2B30)
                                : const Color(0xFFE2E8F0),
                          ),
                        ),
                        child: Column(
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  AppStrings.get('order.subtotal', locale),
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: Colors.grey,
                                  ),
                                ),
                                Text(
                                  NumberUtils.formatCurrency(
                                    order.subtotal,
                                    locale,
                                  ),
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                            if (order.discountTotal > 0) ...[
                              const SizedBox(height: 5),
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    AppStrings.get('order.discount_label', locale),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Colors.green,
                                    ),
                                  ),
                                  Text(
                                    '- ${NumberUtils.formatCurrency(order.discountTotal, locale)}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Colors.green,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                            if (order.taxTotal > 0) ...[
                              const SizedBox(height: 5),
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    AppStrings.phrase('Tax / VAT', locale),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Colors.grey,
                                    ),
                                  ),
                                  Text(
                                    NumberUtils.formatCurrency(
                                      order.taxTotal,
                                      locale,
                                    ),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                            if (order.serviceCharge > 0) ...[
                              const SizedBox(height: 5),
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    AppStrings.phrase('Service Charge', locale),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Colors.grey,
                                    ),
                                  ),
                                  Text(
                                    NumberUtils.formatCurrency(
                                      order.serviceCharge,
                                      locale,
                                    ),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                            const Divider(height: 18),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  AppStrings.phrase('Total Amount', locale),
                                  style: const TextStyle(
                                    fontSize: 14.5,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                                Text(
                                  NumberUtils.formatCurrency(
                                    order.total,
                                    locale,
                                  ),
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w900,
                                    color: biz.primary,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  AppStrings.phrase('Paid Amount', locale),
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: Colors.green,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                Text(
                                  NumberUtils.formatCurrency(
                                    order.paidTotal,
                                    locale,
                                  ),
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: Colors.green,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ],
                            ),
                            if (order.dueTotal > 0) ...[
                              const SizedBox(height: 5),
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    AppStrings.phrase('Due Amount', locale),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Colors.red,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                  Text(
                                    NumberUtils.formatCurrency(
                                      order.dueTotal,
                                      locale,
                                    ),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Colors.red,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              // Bottom Actions: Collect Due / Void / Print Receipt
              Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (order.dueTotal > 0 &&
                        order.status != 'CANCELLED' &&
                        order.status != 'VOID') ...[
                      Row(
                        children: [
                          Expanded(
                            child: ElevatedButton.icon(
                              onPressed: () {
                                Navigator.pop(ctx);
                                _showCollectPaymentDialog(context, order, biz);
                              },
                              icon: const Icon(
                                Icons.payments_rounded,
                                color: Colors.white,
                                size: 17,
                              ),
                              label: Text(
                                AppStrings.phrase('Collect Payment', locale),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w800,
                                  fontSize: 13,
                                ),
                              ),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: const Color(0xFF10B981),
                                padding: const EdgeInsets.symmetric(vertical: 12),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          OutlinedButton.icon(
                            onPressed: () {
                              Navigator.pop(ctx);
                              _confirmVoidOrder(context, order);
                            },
                            icon: const Icon(Icons.block_rounded, size: 16),
                            label: Text(AppStrings.phrase('Void', locale)),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: const Color(0xFFE11D48),
                              side: const BorderSide(color: Color(0xFFFECDD3)),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 12,
                              ),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                    ] else if (order.status != 'CANCELLED' &&
                        order.status != 'VOID') ...[
                      Row(
                        children: [
                          Expanded(
                            child: ElevatedButton.icon(
                              onPressed: () {
                                Navigator.pop(ctx);
                                _showReceiptPrintModal(context, order, biz);
                              },
                              icon: const Icon(
                                Icons.print_rounded,
                                color: Colors.white,
                                size: 17,
                              ),
                              label: Text(
                                AppStrings.phrase('Print Sales Receipt', locale),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w800,
                                  fontSize: 13,
                                ),
                              ),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: biz.primary,
                                padding: const EdgeInsets.symmetric(vertical: 13),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          OutlinedButton.icon(
                            onPressed: () {
                              Navigator.pop(ctx);
                              _confirmVoidOrder(context, order);
                            },
                            icon: const Icon(Icons.block_rounded, size: 16),
                            label: Text(AppStrings.phrase('Void', locale)),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: const Color(0xFFE11D48),
                              side: const BorderSide(color: Color(0xFFFECDD3)),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 13,
                              ),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                    if ((order.dueTotal > 0 &&
                            order.status != 'CANCELLED' &&
                            order.status != 'VOID') ||
                        order.status == 'CANCELLED' ||
                        order.status == 'VOID') ...[
                      if (order.dueTotal > 0 &&
                          order.status != 'CANCELLED' &&
                          order.status != 'VOID')
                        const SizedBox(height: 0),
                      ElevatedButton.icon(
                        onPressed: () {
                          Navigator.pop(ctx);
                          _showReceiptPrintModal(context, order, biz);
                        },
                        icon: const Icon(
                          Icons.print_rounded,
                          color: Colors.white,
                          size: 17,
                        ),
                        label: Text(
                          AppStrings.phrase('Print Sales Receipt', locale),
                          style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w800,
                            fontSize: 13,
                          ),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: biz.primary,
                          padding: const EdgeInsets.symmetric(vertical: 13),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Future<void> _showCollectPaymentDialog(
    BuildContext context,
    SalesOrder order,
    _BusinessTheme biz,
  ) async {
    final locale = context.read<AppProvider>().locale;
    final amountCtrl = TextEditingController(
      text: order.dueTotal.toStringAsFixed(2),
    );
    String method = 'CASH';
    bool submitting = false;

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => AlertDialog(
          title: Text(
            AppStrings.get(
              'orders.collect_due_title',
              locale,
              params: {'orderNo': order.orderNo},
            ),
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: amountCtrl,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: InputDecoration(
                  labelText: AppStrings.phrase('Amount (${AppStrings.currency})', locale),
                  border: const OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: method,
                decoration: InputDecoration(
                  labelText: AppStrings.phrase('Payment Method', locale),
                  border: const OutlineInputBorder(),
                ),
                items: const ['CASH', 'CARD', 'BKASH', 'NAGAD', 'BANK_TRANSFER']
                    .map((m) => DropdownMenuItem(value: m, child: Text(AppI18n.instance.tPhrase(m))))
                    .toList(),
                onChanged: (v) {
                  if (v != null) setDlgState(() => method = v);
                },
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: submitting ? null : () => Navigator.pop(ctx),
              child: Text(AppStrings.get('common.cancel', locale)),
            ),
            ElevatedButton(
              onPressed: submitting
                  ? null
                  : () async {
                      final amt = double.tryParse(amountCtrl.text.trim()) ?? 0;
                      if (amt <= 0) return;
                      setDlgState(() => submitting = true);
                      try {
                        await ApiService.instance.collectOrderPayment(
                          orderId: order.id,
                          amount: amt,
                          method: method,
                          businessType: widget.businessType,
                        );
                        if (ctx.mounted) Navigator.pop(ctx);
                        if (mounted) {
                          _loadOrders();
                          ScaffoldMessenger.of(this.context).showSnackBar(
                            SnackBar(
                              content: Text(
                                AppStrings.phrase('Payment collected successfully', locale),
                              ),
                              backgroundColor: const Color(0xFF10B981),
                            ),
                          );
                        }
                      } catch (e) {
                        setDlgState(() => submitting = false);
                        if (ctx.mounted) {
                          ScaffoldMessenger.of(ctx).showSnackBar(
                            SnackBar(
                              content: Text(e.toString().replaceAll('Exception: ', '')),
                              backgroundColor: const Color(0xFFEF4444),
                            ),
                          );
                        }
                      }
                    },
              style: ElevatedButton.styleFrom(backgroundColor: biz.primary),
              child: submitting
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : Text(
                      AppStrings.phrase('Record Payment', locale),
                      style: const TextStyle(color: Colors.white),
                    ),
            ),
          ],
        ),
      ),
    );
    amountCtrl.dispose();
  }

  Future<void> _confirmVoidOrder(
    BuildContext context,
    SalesOrder order,
  ) async {
    final locale = context.read<AppProvider>().locale;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          AppStrings.phrase('Void / Cancel Invoice?', locale),
        ),
        content: Text(
          AppStrings.get(
            'orders.void_confirm_msg',
            locale,
            params: {'orderNo': order.orderNo},
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(AppStrings.get('common.cancel', locale)),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFFE11D48),
            ),
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(AppStrings.phrase('Void Invoice', locale)),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await ApiService.instance.voidSaleOrder(
        orderId: order.id,
        businessType: widget.businessType,
      );
      if (!mounted) return;
      _loadOrders();
      ScaffoldMessenger.of(this.context).showSnackBar(
        SnackBar(
          content: Text(
            AppStrings.get(
              'orders.voided_success',
              locale,
              params: {'orderNo': order.orderNo},
            ),
          ),
          backgroundColor: const Color(0xFF10B981),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(this.context).showSnackBar(
        SnackBar(
          content: Text(e.toString().replaceAll('Exception: ', '')),
          backgroundColor: const Color(0xFFEF4444),
        ),
      );
    }
  }

  // ── RECEIPT VIEW & PRINT MODAL (Pixel-Perfect Matching POS Thermal Receipt) ──
  void _showReceiptPrintModal(
    BuildContext context,
    SalesOrder order,
    _BusinessTheme biz,
  ) {
    final app = context.read<AppProvider>();
    final isDark = app.isDarkMode;
    final storeName = (app.currentUser?.tenantName ?? '').trim().isNotEmpty
        ? app.currentUser!.tenantName.trim()
        : AppStrings.get(biz.titleKey, app.locale);

    showDialog(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => _SalesOrderReceiptModal(
        order: order,
        biz: biz,
        isDark: isDark,
        businessType: widget.businessType,
        storeName: storeName,
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SALES ORDER THERMAL RECEIPT MODAL (80mm - Pixel-perfect matching POS screen)
// ─────────────────────────────────────────────────────────────────────────────
class _SalesOrderReceiptModal extends StatelessWidget {
  final SalesOrder order;
  final _BusinessTheme biz;
  final bool isDark;
  final String businessType;
  final String storeName;

  const _SalesOrderReceiptModal({
    required this.order,
    required this.biz,
    required this.isDark,
    required this.businessType,
    required this.storeName,
  });

  String _formatDate(DateTime dt) {
    const months = [
      '',
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sept',
      'Oct',
      'Nov',
      'Dec',
    ];
    final m = months[dt.month];
    final hr = dt.hour.toString().padLeft(2, '0');
    final min = dt.minute.toString().padLeft(2, '0');
    return '${dt.day} $m ${dt.year}, $hr:$min';
  }

  Widget _buildDashedDivider() {
    return LayoutBuilder(
      builder: (context, constraints) {
        final boxWidth = constraints.constrainWidth();
        const dashWidth = 4.0;
        const dashSpace = 3.0;
        final dashCount = (boxWidth / (dashWidth + dashSpace)).floor();
        return Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: List.generate(dashCount, (_) {
            return const SizedBox(
              width: dashWidth,
              height: 1,
              child: DecoratedBox(
                decoration: BoxDecoration(color: Color(0xFFCBD5E1)),
              ),
            );
          }),
        );
      },
    );
  }

  Widget _buildBarcode() {
    final barPattern = [
      3,
      1,
      2,
      2,
      1,
      3,
      1,
      2,
      3,
      1,
      1,
      2,
      2,
      1,
      3,
      2,
      1,
      1,
      3,
      2,
      1,
      2,
      3,
      1,
      2,
      1,
      3,
      1,
      2,
      2,
      1,
      3,
    ];
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: barPattern.asMap().entries.map((entry) {
        final isBlack = entry.key % 2 == 0;
        final width = entry.value.toDouble() * 1.5;
        return Container(
          width: width,
          height: 38,
          color: isBlack
              ? (isDark ? Colors.grey.shade300 : const Color(0xFF1E293B))
              : Colors.transparent,
        );
      }).toList(),
    );
  }

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    final receiptBg = isDark ? const Color(0xFF1E1E1E) : Colors.white;
    final textDark = isDark ? Colors.white : const Color(0xFF0F172A);
    final textMuted = isDark ? Colors.grey.shade400 : const Color(0xFF475569);
    final borderColor = isDark
        ? const Color(0xFF334155)
        : const Color(0xFFC7D2FE);
    final fmt = NumberFormat('#,##0.00');

    final cleanBiz = businessType.toLowerCase().trim();
    final badgeText = cleanBiz == 'wholesale'
        ? AppI18n.instance.tPhrase('WHOLESALE ORDER COMPLETED & DISPATCHED')
        : (cleanBiz == 'pharmacy'
              ? AppI18n.instance.tPhrase('PHARMACY DISPENSE & ORDER COMPLETED')
              : (cleanBiz == 'grocery'
                    ? AppI18n.instance.tPhrase('GROCERY ORDER COMPLETED & VERIFIED')
                    : AppI18n.instance.tPhrase('SALE ORDER COMPLETED & DISPATCHED')));

    final cust = order.customerName.isNotEmpty
        ? order.customerName
        : AppI18n.instance.tPhrase('Walk-in Customer');
    final custShort = cust.length > 22 ? '${cust.substring(0, 20)}...' : cust;

    return Dialog(
      backgroundColor: Colors.transparent,
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // ── Top Success Pill Badge ─────────────────────────────────────
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              decoration: BoxDecoration(
                color: const Color(0xFFECFDF5),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: const Color(0xFFA7F3D0)),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.check_circle_outline_rounded,
                    size: 16,
                    color: Color(0xFF10B981),
                  ),
                  const SizedBox(width: 6),
                  Text(
                    badgeText,
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF059669),
                      letterSpacing: 0.5,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),

            // ── Thermal Receipt Card ───────────────────────────────────────
            Container(
              width: 380,
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 20),
              decoration: BoxDecoration(
                color: receiptBg,
                borderRadius: BorderRadius.circular(4),
                border: Border.all(color: borderColor, width: 1.2),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.12),
                    blurRadius: 18,
                    offset: const Offset(0, 6),
                  ),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // 1. Company Header
                  Center(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Image.asset(
                        isDark
                            ? 'assets/images/salepay-logo-white.png'
                            : 'assets/images/salepay-logo-blue.png',
                        height: 28,
                        fit: BoxFit.contain,
                      ),
                    ),
                  ),
                  Center(
                    child: Text(
                      storeName.toUpperCase(),
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 1.4,
                        color: textDark,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ),
                  const SizedBox(height: 4),
                  Center(
                    child: Text(
                      order.branchName.isNotEmpty
                          ? '${order.branchName} · Cashier: ${order.cashierName}'
                          : 'Cashier: ${order.cashierName}',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 9.5,
                        color: textMuted,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ),
                  const SizedBox(height: 2),
                  Center(
                    child: Text(
                      'Mushak-6.3 · ${businessType.toUpperCase()}',
                      style: TextStyle(
                        fontSize: 9,
                        color: textMuted,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),

                  // Divider
                  _buildDashedDivider(),
                  const SizedBox(height: 8),

                  // 2. Invoice & Customer details
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Flexible(
                        child: Text(
                          'Order: ${order.orderNo}',
                          style: TextStyle(
                            fontSize: 10,
                            color: textMuted,
                            fontFamily: 'monospace',
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'Date: ${_formatDate(order.orderDate)}',
                        style: TextStyle(
                          fontSize: 10,
                          color: textMuted,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Flexible(
                        child: Text(
                          'Cust: $custShort',
                          style: TextStyle(
                            fontSize: 10,
                            color: textMuted,
                            fontFamily: 'monospace',
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'Source: ${order.source.toUpperCase()}',
                        style: TextStyle(
                          fontSize: 10,
                          color: textMuted,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),

                  // Divider
                  _buildDashedDivider(),
                  const SizedBox(height: 8),

                  // 3. Table Headers
                  Row(
                    children: [
                      Expanded(
                        flex: 5,
                        child: Text(
                          'ITEM / SKU',
                          style: TextStyle(
                            fontSize: 9.5,
                            fontWeight: FontWeight.w800,
                            color: textMuted,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                      Expanded(
                        flex: 2,
                        child: Text(
                          'QTY',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 9.5,
                            fontWeight: FontWeight.w800,
                            color: textMuted,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                      Expanded(
                        flex: 3,
                        child: Text(
                          'RATE',
                          textAlign: TextAlign.right,
                          style: TextStyle(
                            fontSize: 9.5,
                            fontWeight: FontWeight.w800,
                            color: textMuted,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                      Expanded(
                        flex: 3,
                        child: Text(
                          'TOTAL',
                          textAlign: TextAlign.right,
                          style: TextStyle(
                            fontSize: 9.5,
                            fontWeight: FontWeight.w800,
                            color: textMuted,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),

                  // 4. Item Rows
                  if (order.items.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Text(
                        'Standard Order Items',
                        style: TextStyle(
                          fontSize: 10,
                          color: textMuted,
                          fontStyle: FontStyle.italic,
                          fontFamily: 'monospace',
                        ),
                      ),
                    )
                  else
                    ...order.items.map((item) {
                      return Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              flex: 5,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    item.name,
                                    style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                      color: textDark,
                                      fontFamily: 'monospace',
                                    ),
                                  ),
                                  Text(
                                    'SKU: ${item.sku.isNotEmpty ? item.sku : "SKU-001"} • ${order.branchName.isNotEmpty ? order.branchName : AppI18n.instance.tPhrase("Main WH")}',
                                    style: const TextStyle(
                                      fontSize: 8.5,
                                      color: Color(0xFF94A3B8),
                                      fontFamily: 'monospace',
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Expanded(
                              flex: 2,
                              child: Padding(
                                padding: const EdgeInsets.only(top: 2),
                                child: Text(
                                  '${item.qty}',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: textDark,
                                    fontFamily: 'monospace',
                                  ),
                                ),
                              ),
                            ),
                            Expanded(
                              flex: 3,
                              child: Padding(
                                padding: const EdgeInsets.only(top: 2),
                                child: Text(
                                  '${AppStrings.currency}${fmt.format(item.unitPrice)}',
                                  textAlign: TextAlign.right,
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: textMuted,
                                    fontFamily: 'monospace',
                                  ),
                                ),
                              ),
                            ),
                            Expanded(
                              flex: 3,
                              child: Padding(
                                padding: const EdgeInsets.only(top: 2),
                                child: Text(
                                  '${AppStrings.currency}${fmt.format(item.lineTotal)}',
                                  textAlign: TextAlign.right,
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w800,
                                    color: textDark,
                                    fontFamily: 'monospace',
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      );
                    }),
                  const SizedBox(height: 6),

                  // Divider
                  _buildDashedDivider(),
                  const SizedBox(height: 8),

                  // 5. Subtotal & Financial Breakdown
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Subtotal:',
                        style: TextStyle(
                          fontSize: 11,
                          color: textMuted,
                          fontFamily: 'monospace',
                        ),
                      ),
                      Text(
                        '${AppStrings.currency}${fmt.format(order.subtotal)}',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: textDark,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                  if (order.discountTotal > 0) ...[
                    const SizedBox(height: 4),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Special Discount:',
                          style: TextStyle(
                            fontSize: 11,
                            color: Colors.green,
                            fontFamily: 'monospace',
                          ),
                        ),
                        Text(
                          '-${AppStrings.currency}${fmt.format(order.discountTotal)}',
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                            color: Colors.green,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ],
                    ),
                  ],
                  const SizedBox(height: 4),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'VAT (Mushak 6.3 - 15%):',
                        style: TextStyle(
                          fontSize: 11,
                          color: textMuted,
                          fontFamily: 'monospace',
                        ),
                      ),
                      Text(
                        '${AppStrings.currency}${fmt.format(order.taxTotal)}',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: textDark,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Shipping & Handling:',
                        style: TextStyle(
                          fontSize: 11,
                          color: textMuted,
                          fontFamily: 'monospace',
                        ),
                      ),
                      Text(
                        '${AppStrings.currency}${fmt.format(order.serviceCharge)}',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: textDark,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),

                  // Solid Line
                  const Divider(
                    color: Color(0xFFCBD5E1),
                    height: 1,
                    thickness: 1,
                  ),
                  const SizedBox(height: 6),

                  // Net Payable
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Net Payable:',
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w900,
                          color: textDark,
                          fontFamily: 'monospace',
                        ),
                      ),
                      Text(
                        '${AppStrings.currency}${fmt.format(order.total)}',
                        style: TextStyle(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w900,
                          color: biz.primary,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),

                  // Solid Line
                  const Divider(
                    color: Color(0xFFCBD5E1),
                    height: 1,
                    thickness: 1,
                  ),
                  const SizedBox(height: 6),

                  // Tender Details
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Tender Method:',
                        style: TextStyle(
                          fontSize: 11,
                          color: textMuted,
                          fontFamily: 'monospace',
                        ),
                      ),
                      Text(
                        order.paymentMethod,
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: textDark,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                  if (order.tenderedAmount > 0) ...[
                    const SizedBox(height: 4),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'Tendered / Received:',
                          style: TextStyle(
                            fontSize: 11,
                            color: textMuted,
                            fontFamily: 'monospace',
                          ),
                        ),
                        Text(
                          '${AppStrings.currency}${fmt.format(order.tenderedAmount)}',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                            color: textDark,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ],
                    ),
                  ],
                  const SizedBox(height: 4),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Paid Amount:',
                        style: TextStyle(
                          fontSize: 11,
                          color: textMuted,
                          fontFamily: 'monospace',
                        ),
                      ),
                      Text(
                        '${AppStrings.currency}${fmt.format(order.paidTotal)}',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: textDark,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                  if (order.dueTotal > 0) ...[
                    const SizedBox(height: 4),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Remaining Due:',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFFEF4444),
                            fontFamily: 'monospace',
                          ),
                        ),
                        Text(
                          '${AppStrings.currency}${fmt.format(order.dueTotal)}',
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w900,
                            color: Color(0xFFEF4444),
                            fontFamily: 'monospace',
                          ),
                        ),
                      ],
                    ),
                  ],
                  if (order.changeReturn > 0 ||
                      order.tenderedAmount > order.total) ...[
                    const SizedBox(height: 4),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Change / Return:',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF059669),
                            fontFamily: 'monospace',
                          ),
                        ),
                        Text(
                          '${AppStrings.currency}${fmt.format(order.changeReturn > 0 ? order.changeReturn : (order.tenderedAmount - order.total))}',
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w900,
                            color: Color(0xFF059669),
                            fontFamily: 'monospace',
                          ),
                        ),
                      ],
                    ),
                  ],
                  const SizedBox(height: 10),

                  // Divider
                  _buildDashedDivider(),
                  const SizedBox(height: 12),

                  // 6. Barcode Section
                  Center(child: _buildBarcode()),
                  const SizedBox(height: 4),
                  Center(
                    child: Text(
                      '*${order.orderNo}*',
                      style: const TextStyle(
                        fontSize: 10,
                        color: Color(0xFF64748B),
                        letterSpacing: 2,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),

                  // 7. Footer Greetings
                  Center(
                    child: Text(
                      AppI18n.instance.tPhrase('Thank you for your business! Please\nvisit us again.'),
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        color: textMuted,
                        fontFamily: 'monospace',
                        height: 1.3,
                      ),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Center(
                    child: Text(
                      'Software By Blue Oceans Technologies Ltd',
                      style: TextStyle(
                        fontSize: 9,
                        color: isDark
                            ? Colors.grey.shade500
                            : const Color(0xFF94A3B8),
                        fontFamily: 'monospace',
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),

            // ── Bottom Action Buttons ──────────────────────────────────────
            SizedBox(
              width: 380,
              child: Row(
                children: [
                  // Print Thermal (80mm)
                  Expanded(
                    child: InkWell(
                      onTap: () async {
                        final receiptData = MobileReceiptData(
                          storeName: storeName,
                          storeAddress: order.branchName.isNotEmpty ? order.branchName : null,
                          invoiceNo: order.orderNo,
                          dateStr: _formatDate(order.orderDate),
                          items: order.items
                              .map((it) => ReceiptLineItem(
                                    name: it.name,
                                    qty: it.qty,
                                    unitPrice: it.unitPrice,
                                    lineTotal: it.lineTotal,
                                  ))
                              .toList(),
                          subtotal: order.subtotal,
                          vatAmount: order.taxTotal,
                          discountTotal: order.discountTotal,
                          netPayable: order.total,
                          paidAmount: order.paidTotal,
                          changeAmount: order.changeReturn,
                          paymentMethod: order.paymentMethod,
                          currencyCode: 'BDT',
                        );
                        final printed = await printWebDocument(receiptData: receiptData);
                        if (!context.mounted) return;
                        if (printed) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(
                                'Printed Thermal Receipt (80mm) for ${order.orderNo}',
                              ),
                              duration: const Duration(seconds: 2),
                              backgroundColor: biz.primary,
                            ),
                          );
                        } else {
                          final ipCtrl = TextEditingController();
                          final prefs = await SharedPreferences.getInstance();
                          ipCtrl.text = prefs.getString('bpos_printer_ip') ?? '';
                          if (!context.mounted) {
                            ipCtrl.dispose();
                            return;
                          }
                          await showDialog(
                            context: context,
                            builder: (pCtx) => AlertDialog(
                              title: Text(AppI18n.instance.tPhrase('Thermal Printer / Receipt')),
                              content: TextField(
                                controller: ipCtrl,
                                decoration: InputDecoration(
                                  labelText: AppI18n.instance.tPhrase('Wi-Fi / LAN Printer IP (Port 9100)'),
                                  hintText: '192.168.1.200',
                                  border: const OutlineInputBorder(),
                                ),
                              ),
                              actions: [
                                TextButton(
                                  onPressed: () async {
                                    final lines = [
                                      storeName,
                                      'Invoice: ${order.orderNo}',
                                      'Date: ${_formatDate(order.orderDate)}',
                                      'Customer: ${order.customerName}',
                                      '--------------------------------',
                                      ...order.items.map((i) => '${i.name} x${i.qty} = ${i.lineTotal.toStringAsFixed(2)}'),
                                      '--------------------------------',
                                      'Total: ${order.total.toStringAsFixed(2)}',
                                      'Paid: ${order.paidTotal.toStringAsFixed(2)} (${order.paymentMethod})',
                                    ].join('\n');
                                    await Clipboard.setData(ClipboardData(text: lines));
                                    if (pCtx.mounted) Navigator.pop(pCtx);
                                    if (context.mounted) {
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(content: Text(AppI18n.instance.tPhrase('Receipt copied to clipboard'))),
                                      );
                                    }
                                  },
                                  child: Text(AppI18n.instance.tPhrase('Copy Receipt')),
                                ),
                                ElevatedButton(
                                  onPressed: () async {
                                    final host = ipCtrl.text.trim();
                                    if (host.isEmpty) return;
                                    await prefs.setString('bpos_printer_ip', host);
                                    final bytes = ThermalPrinterService.buildEscPosReceipt(receiptData);
                                    final okPrint = await ThermalPrinterService.printViaWifi(host: host, bytes: bytes);
                                    if (pCtx.mounted) Navigator.pop(pCtx);
                                    if (context.mounted) {
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(
                                          content: Text(okPrint
                                              ? 'Sent receipt to printer ($host)'
                                              : 'Could not reach printer at $host:9100'),
                                          backgroundColor: okPrint ? biz.primary : const Color(0xFFEF4444),
                                        ),
                                      );
                                    }
                                  },
                                  child: Text(AppI18n.instance.tPhrase('Save & Print')),
                                ),
                              ],
                            ),
                          );
                          ipCtrl.dispose();
                        }
                      },
                      borderRadius: BorderRadius.circular(4),
                      child: Container(
                        height: 44,
                        decoration: BoxDecoration(
                          color: isDark
                              ? const Color(0xFF242424)
                              : Colors.white,
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(color: const Color(0xFFC7D2FE)),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.print_outlined,
                              size: 16,
                              color: isDark
                                  ? Colors.white
                                  : const Color(0xFF334155),
                            ),
                            const SizedBox(width: 8),
                            Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Print Thermal',
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    color: isDark
                                        ? Colors.white
                                        : const Color(0xFF1E293B),
                                    height: 1.1,
                                  ),
                                ),
                                Text(
                                  '(80mm)',
                                  style: TextStyle(
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.w600,
                                    color: isDark
                                        ? Colors.grey.shade400
                                        : const Color(0xFF64748B),
                                    height: 1.1,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),

                  // Close Button
                  Expanded(
                    child: InkWell(
                      onTap: () => Navigator.of(context).pop(),
                      borderRadius: BorderRadius.circular(4),
                      child: Container(
                        height: 44,
                        decoration: BoxDecoration(
                          color: biz.primary,
                          borderRadius: BorderRadius.circular(4),
                          boxShadow: [
                            BoxShadow(
                              color: biz.primary.withValues(alpha: 0.35),
                              blurRadius: 6,
                              offset: const Offset(0, 2),
                            ),
                          ],
                        ),
                        child: const Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.close_rounded,
                              size: 18,
                              color: Colors.white,
                            ),
                            SizedBox(width: 6),
                            Text(
                              'Close',
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w800,
                                color: Colors.white,
                              ),
                            ),
                          ],
                        ),
                      ),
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

// ── THEME HELPER ──
class _BusinessTheme {
  final Color primary;
  final Color dark;
  final IconData icon;
  final String titleKey;
  final String subtitleKey;

  const _BusinessTheme({
    required this.primary,
    required this.dark,
    required this.icon,
    required this.titleKey,
    required this.subtitleKey,
  });
}

// ── 5 KPI METRICS CARDS (INCLUDES TOTAL & TODAY) ──
class _OrdersKpiBar extends StatelessWidget {
  final int totalOrders;
  final int todayOrders;
  final double totalVolume;
  final int completedCount;
  final int pendingCount;
  final String locale;
  final bool isDark;
  final bool isMobile;
  final Color cardBg;
  final Color borderColor;
  final Color textPrimary;
  final Color textSecondary;
  final Color accentColor;

  const _OrdersKpiBar({
    required this.totalOrders,
    required this.todayOrders,
    required this.totalVolume,
    required this.completedCount,
    required this.pendingCount,
    required this.locale,
    required this.isDark,
    required this.isMobile,
    required this.cardBg,
    required this.borderColor,
    required this.textPrimary,
    required this.textSecondary,
    required this.accentColor,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    final items = [
      {
        'label': AppStrings.get('sales_history.total_orders', locale),
        'val': NumberUtils.formatNumber(totalOrders, locale),
        'sub': AppStrings.phrase('All time', locale),
        'color': const Color(0xFF6366F1),
        'icon': Icons.inventory_2_rounded,
      },
      {
        'label': AppStrings.get('dashboard.todays_orders', locale),
        'val': NumberUtils.formatNumber(todayOrders, locale),
        'sub': AppStrings.phrase('Placed today', locale),
        'color': accentColor,
        'icon': Icons.today_rounded,
      },
      {
        'label': AppStrings.phrase('Sales Volume', locale),
        'val': NumberUtils.formatCurrency(totalVolume, locale),
        'sub': AppStrings.phrase('Total revenue', locale),
        'color': const Color(0xFF10B981),
        'icon': Icons.payments_rounded,
      },
      {
        'label': AppStrings.phrase('Completed', locale),
        'val': NumberUtils.formatNumber(completedCount, locale),
        'sub': AppStrings.phrase('Paid / Delivered', locale),
        'color': const Color(0xFF0284C7),
        'icon': Icons.check_circle_rounded,
      },
      {
        'label': AppStrings.phrase('Pending', locale),
        'val': NumberUtils.formatNumber(pendingCount, locale),
        'sub': AppStrings.phrase('In queue', locale),
        'color': const Color(0xFFF59E0B),
        'icon': Icons.hourglass_top_rounded,
      },
    ];

    if (isMobile) {
      // Sleek horizontal swipeable strip on mobile - takes only ~72px height!
      return SizedBox(
        height: 72,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: items.length,
          separatorBuilder: (ctx, index) => const SizedBox(width: 8),
          itemBuilder: (ctx, index) {
            final i = items[index];
            final color = i['color'] as Color;
            return Container(
              width: 140,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: borderColor),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.02),
                    blurRadius: 4,
                    offset: const Offset(0, 1.5),
                  ),
                ],
              ),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(7),
                    decoration: BoxDecoration(
                      color: color.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Icon(i['icon'] as IconData, color: color, size: 16),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          i['label'] as String,
                          style: TextStyle(
                            fontSize: 10,
                            color: textSecondary,
                            fontWeight: FontWeight.w600,
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                        const SizedBox(height: 1),
                        Text(
                          i['val'] as String,
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w900,
                            color: textPrimary,
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      );
    }

    return Row(
      children: items
          .map(
            (i) => Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 5),
                child: _kpiTile(i),
              ),
            ),
          )
          .toList(),
    );
  }

  Widget _kpiTile(Map<String, dynamic> i) {
    final color = i['color'] as Color;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.25 : 0.02),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(i['icon'] as IconData, color: color, size: 22),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  i['label'] as String,
                  style: TextStyle(
                    fontSize: 11,
                    color: textSecondary,
                    fontWeight: FontWeight.w600,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 2),
                Text(
                  i['val'] as String,
                  style: TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w900,
                    color: textPrimary,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  i['sub'] as String,
                  style: TextStyle(
                    fontSize: 9.5,
                    color: textSecondary.withValues(alpha: 0.8),
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ── FILTER AND SEARCH BAR ──
class _FilterSearchBar extends StatelessWidget {
  final TextEditingController searchCtrl;
  final String selectedStatus;
  final ValueChanged<String> onSearch;
  final ValueChanged<String> onStatusChanged;
  final VoidCallback onRefresh;
  final String locale;
  final bool isDark;
  final bool isMobile;
  final Color cardBg;
  final Color borderColor;
  final Color textPrimary;
  final Color textSecondary;
  final Color accentColor;

  const _FilterSearchBar({
    required this.searchCtrl,
    required this.selectedStatus,
    required this.onSearch,
    required this.onStatusChanged,
    required this.onRefresh,
    required this.locale,
    required this.isDark,
    required this.isMobile,
    required this.cardBg,
    required this.borderColor,
    required this.textPrimary,
    required this.textSecondary,
    required this.accentColor,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    final statuses = [
      'ALL',
      'CONFIRMED',
      'COMPLETED',
      'PAID',
      'PENDING',
      'CANCELLED',
    ];

    return Container(
      padding: EdgeInsets.all(isMobile ? 10 : 14),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        children: [
          Row(
            children: [
              // Search input
              Expanded(
                child: SizedBox(
                  height: isMobile ? 38 : 42,
                  child: TextField(
                    controller: searchCtrl,
                    onChanged: onSearch,
                    style: TextStyle(
                      fontSize: isMobile ? 12 : 13,
                      color: textPrimary,
                    ),
                    decoration: InputDecoration(
                      hintText: AppStrings.phrase('Search by order no, customer or phone...', locale),
                      hintStyle: TextStyle(
                        fontSize: isMobile ? 11.5 : 12,
                        color: textSecondary,
                      ),
                      prefixIcon: Icon(
                        Icons.search_rounded,
                        size: isMobile ? 18 : 20,
                        color: textSecondary,
                      ),
                      suffixIcon: searchCtrl.text.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.clear_rounded, size: 16),
                              onPressed: () {
                                searchCtrl.clear();
                                onSearch('');
                              },
                            )
                          : null,
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 0,
                      ),
                      filled: true,
                      fillColor: borderColor.withValues(alpha: 0.3),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: BorderSide.none,
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              // Refresh button
              IconButton(
                onPressed: onRefresh,
                icon: const Icon(Icons.refresh_rounded, size: 18),
                tooltip: AppStrings.phrase('Refresh', locale),
                padding: EdgeInsets.zero,
                constraints: BoxConstraints(
                  minWidth: isMobile ? 36 : 40,
                  minHeight: isMobile ? 36 : 40,
                ),
                style: IconButton.styleFrom(
                  backgroundColor: borderColor.withValues(alpha: 0.3),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
              ),
            ],
          ),
          SizedBox(height: isMobile ? 8 : 12),
          // Status Filter Chips
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: statuses.map((st) {
                final isSelected = selectedStatus == st;
                final label = AppStrings.get(
                  'orders.status_${st.toLowerCase()}',
                  locale,
                  fallback: st,
                );

                return Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: FilterChip(
                    label: Text(label),
                    selected: isSelected,
                    onSelected: (_) => onStatusChanged(st),
                    selectedColor: accentColor.withValues(alpha: 0.18),
                    checkmarkColor: accentColor,
                    padding: isMobile
                        ? const EdgeInsets.symmetric(horizontal: 4, vertical: 0)
                        : null,
                    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    labelStyle: TextStyle(
                      fontSize: isMobile ? 11 : 12,
                      fontWeight: isSelected
                          ? FontWeight.w800
                          : FontWeight.w600,
                      color: isSelected ? accentColor : textSecondary,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                      side: BorderSide(
                        color: isSelected ? accentColor : borderColor,
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
        ],
      ),
    );
  }
}

// ── ORDERS TABLE VIEW (FOR DESKTOP / WIDE WEB VIEW) ──
class _OrdersTableView extends StatelessWidget {
  final List<SalesOrder> orders;
  final String locale;
  final bool isDark;
  final Color cardBg;
  final Color borderColor;
  final Color textPrimary;
  final Color textSecondary;
  final Color accentColor;
  final ValueChanged<SalesOrder> onViewDetails;
  final ValueChanged<SalesOrder> onPrintReceipt;

  const _OrdersTableView({
    required this.orders,
    required this.locale,
    required this.isDark,
    required this.cardBg,
    required this.borderColor,
    required this.textPrimary,
    required this.textSecondary,
    required this.accentColor,
    required this.onViewDetails,
    required this.onPrintReceipt,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return Container(
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.25 : 0.03),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        children: [
          // Table Header
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
            decoration: BoxDecoration(
              color: (isDark ? Colors.white : Colors.black).withValues(
                alpha: 0.03,
              ),
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(14),
              ),
              border: Border(bottom: BorderSide(color: borderColor)),
            ),
            child: Row(
              children: [
                Expanded(
                  flex: 3,
                  child: Text(
                    AppStrings.phrase('Order # & Source', locale),
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: textSecondary,
                    ),
                  ),
                ),
                Expanded(
                  flex: 2,
                  child: Text(
                    AppStrings.phrase('Order Date', locale),
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: textSecondary,
                    ),
                  ),
                ),
                Expanded(
                  flex: 2,
                  child: Text(
                    AppStrings.phrase('Line Items', locale),
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: textSecondary,
                    ),
                  ),
                ),
                Expanded(
                  flex: 2,
                  child: Text(
                    AppStrings.phrase('Payment Method', locale),
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: textSecondary,
                    ),
                  ),
                ),
                Expanded(
                  flex: 2,
                  child: Text(
                    AppStrings.phrase('Total / Due', locale),
                    textAlign: TextAlign.right,
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: textSecondary,
                    ),
                  ),
                ),
                Expanded(
                  flex: 2,
                  child: Text(
                    AppStrings.phrase('Fulfillment Status', locale),
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: textSecondary,
                    ),
                  ),
                ),
                Expanded(
                  flex: 2,
                  child: Text(
                    AppStrings.phrase('Actions', locale),
                    textAlign: TextAlign.right,
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: textSecondary,
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Table Rows
          ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: orders.length,
            separatorBuilder: (ctx, index) =>
                Divider(height: 1, color: borderColor),
            itemBuilder: (ctx, idx) {
              final order = orders[idx];
              final statusColor =
                  (order.status == 'COMPLETED' ||
                      order.status == 'CONFIRMED' ||
                      order.status == 'PAID' ||
                      order.status == 'DELIVERED')
                  ? const Color(0xFF10B981)
                  : (order.status == 'CANCELLED'
                        ? const Color(0xFFEF4444)
                        : const Color(0xFFF59E0B));

              final dateStr =
                  '${order.orderDate.day.toString().padLeft(2, '0')}/${order.orderDate.month.toString().padLeft(2, '0')}/${order.orderDate.year}';
              final timeStr =
                  '${order.orderDate.hour.toString().padLeft(2, '0')}:${order.orderDate.minute.toString().padLeft(2, '0')}';

              return InkWell(
                onTap: () => onViewDetails(order),
                hoverColor: accentColor.withValues(alpha: 0.04),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 20,
                    vertical: 14,
                  ),
                  child: Row(
                    children: [
                      // Order # & Source & Customer
                      Expanded(
                        flex: 3,
                        child: Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: accentColor.withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Icon(
                                Icons.inventory_2_outlined,
                                color: accentColor,
                                size: 16,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    order.orderNo,
                                    style: TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w800,
                                      color: textPrimary,
                                    ),
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  Text(
                                    '${order.customerName} • ${order.source}',
                                    style: TextStyle(
                                      fontSize: 11,
                                      color: textSecondary,
                                    ),
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),

                      // Order Date
                      Expanded(
                        flex: 2,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              dateStr,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: textPrimary,
                              ),
                            ),
                            Text(
                              timeStr,
                              style: TextStyle(
                                fontSize: 10.5,
                                color: textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),

                      // Line Items
                      Expanded(
                        flex: 2,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 7,
                                vertical: 2,
                              ),
                              decoration: BoxDecoration(
                                color: borderColor.withValues(alpha: 0.6),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Text(
                                '${order.items.length} ${AppStrings.phrase('items', locale)}',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: textPrimary,
                                ),
                              ),
                            ),
                            if (order.items.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 2),
                                child: Text(
                                  order.items.first.name,
                                  style: TextStyle(
                                    fontSize: 10.5,
                                    color: textSecondary,
                                  ),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                          ],
                        ),
                      ),

                      // Payment Method
                      Expanded(
                        flex: 2,
                        child: Center(
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 3.5,
                            ),
                            decoration: BoxDecoration(
                              color: borderColor.withValues(alpha: 0.5),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              order.paymentMethod,
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: textPrimary,
                              ),
                            ),
                          ),
                        ),
                      ),

                      // Total / Due
                      Expanded(
                        flex: 2,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              NumberUtils.formatCurrency(order.total, locale),
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w800,
                                color: textPrimary,
                              ),
                            ),
                            const SizedBox(height: 2),
                            if (order.dueTotal > 0)
                              Text(
                                '- ${NumberUtils.formatCurrency(order.dueTotal, locale)}',
                                style: const TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w800,
                                  color: Color(0xFFEF4444),
                                ),
                              )
                            else
                              Text(
                                NumberUtils.formatCurrency(0, locale),
                                style: const TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF10B981),
                                ),
                              ),
                          ],
                        ),
                      ),

                      // Status Badge
                      Expanded(
                        flex: 2,
                        child: Center(
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 3.5,
                            ),
                            decoration: BoxDecoration(
                              color: statusColor.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(
                                color: statusColor.withValues(alpha: 0.3),
                              ),
                            ),
                            child: Text(
                              order.status,
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w800,
                                color: statusColor,
                              ),
                            ),
                          ),
                        ),
                      ),

                      // Actions
                      Expanded(
                        flex: 2,
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            IconButton(
                              onPressed: () => onViewDetails(order),
                              icon: const Icon(
                                Icons.visibility_outlined,
                                size: 18,
                              ),
                              tooltip: AppStrings.phrase('Order Details', locale),
                              color: textSecondary,
                              hoverColor: accentColor.withValues(alpha: 0.1),
                            ),
                            IconButton(
                              onPressed: () => onPrintReceipt(order),
                              icon: const Icon(Icons.print_outlined, size: 18),
                              tooltip: AppStrings.phrase('Print Invoice Receipt', locale),
                              color: accentColor,
                              hoverColor: accentColor.withValues(alpha: 0.1),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

// ── ORDERS CARD LIST (IMPROVED SLEEK MOBILE APP UI) ──
class _OrdersCardList extends StatelessWidget {
  final List<SalesOrder> orders;
  final String locale;
  final bool isDark;
  final Color cardBg;
  final Color borderColor;
  final Color textPrimary;
  final Color textSecondary;
  final Color accentColor;
  final ValueChanged<SalesOrder> onViewDetails;
  final ValueChanged<SalesOrder> onPrintReceipt;

  const _OrdersCardList({
    required this.orders,
    required this.locale,
    required this.isDark,
    required this.cardBg,
    required this.borderColor,
    required this.textPrimary,
    required this.textSecondary,
    required this.accentColor,
    required this.onViewDetails,
    required this.onPrintReceipt,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return ListView.separated(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: orders.length,
      separatorBuilder: (ctx, index) => const SizedBox(height: 8),
      itemBuilder: (ctx, idx) {
        final order = orders[idx];
        final isPaid = order.paymentStatus == 'PAID';
        final statusColor =
            (order.status == 'COMPLETED' ||
                order.status == 'CONFIRMED' ||
                order.status == 'PAID' ||
                order.status == 'DELIVERED')
            ? const Color(0xFF10B981)
            : (order.status == 'CANCELLED'
                  ? const Color(0xFFEF4444)
                  : const Color(0xFFF59E0B));

        final timeStr =
            '${order.orderDate.hour.toString().padLeft(2, '0')}:${order.orderDate.minute.toString().padLeft(2, '0')}';
        final dateStr =
            '${order.orderDate.day.toString().padLeft(2, '0')}/${order.orderDate.month.toString().padLeft(2, '0')}';

        return InkWell(
          onTap: () => onViewDetails(order),
          borderRadius: BorderRadius.circular(12),
          child: Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: cardBg,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: borderColor),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.02),
                  blurRadius: 5,
                  offset: const Offset(0, 1.5),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Top Row: Order #, Source Badge & Status Badge
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: accentColor.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(7),
                      ),
                      child: Icon(
                        Icons.receipt_rounded,
                        color: accentColor,
                        size: 15,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        order.orderNo,
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w900,
                          color: textPrimary,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    // Source Pill
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: borderColor.withValues(alpha: 0.6),
                        borderRadius: BorderRadius.circular(5),
                      ),
                      child: Text(
                        order.source,
                        style: TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w700,
                          color: textSecondary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    // Status Pill
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 7,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: statusColor.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(5),
                        border: Border.all(
                          color: statusColor.withValues(alpha: 0.25),
                        ),
                      ),
                      child: Text(
                        order.status,
                        style: TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w800,
                          color: statusColor,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),

                // Middle Row: Customer Info & Timestamp
                Row(
                  children: [
                    Icon(
                      Icons.person_outline_rounded,
                      size: 14,
                      color: textSecondary,
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        order.customerName,
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                          color: textPrimary,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Icon(
                      Icons.schedule_rounded,
                      size: 13,
                      color: textSecondary,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      '$dateStr • $timeStr',
                      style: TextStyle(
                        fontSize: 10.5,
                        color: textSecondary,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),

                // Divider line
                Divider(height: 1, color: borderColor.withValues(alpha: 0.5)),
                const SizedBox(height: 8),

                // Bottom Row: Items count + Total + Paid/Due & Quick Action Buttons
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    // Items count & payment method
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${order.items.length} ${AppStrings.phrase('items', locale)}',
                            style: TextStyle(
                              fontSize: 11,
                              color: textSecondary,
                              fontWeight: FontWeight.w500,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 1),
                          Text(
                            '${order.paymentStatus} (${order.paymentMethod})',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: isPaid
                                  ? const Color(0xFF10B981)
                                  : const Color(0xFFF59E0B),
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),

                    // Amount & Actions
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              NumberUtils.formatCurrency(order.total, locale),
                              style: TextStyle(
                                fontSize: 14.5,
                                fontWeight: FontWeight.w900,
                                color: textPrimary,
                              ),
                            ),
                            if (order.dueTotal > 0)
                              Text(
                                '- ${NumberUtils.formatCurrency(order.dueTotal, locale)}',
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  color: Color(0xFFEF4444),
                                ),
                              )
                            else
                              Text(
                                NumberUtils.formatCurrency(0, locale),
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF10B981),
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(width: 10),
                        // Quick Action Icon Buttons
                        IconButton(
                          onPressed: () => onViewDetails(order),
                          icon: const Icon(Icons.visibility_outlined, size: 16),
                          tooltip: AppStrings.phrase('Details', locale),
                          padding: EdgeInsets.zero,
                          constraints: const BoxConstraints(
                            minWidth: 28,
                            minHeight: 28,
                          ),
                          style: IconButton.styleFrom(
                            backgroundColor: borderColor.withValues(
                              alpha: 0.35,
                            ),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(6),
                            ),
                          ),
                          color: textSecondary,
                        ),
                        const SizedBox(width: 4),
                        IconButton(
                          onPressed: () => onPrintReceipt(order),
                          icon: const Icon(Icons.print_outlined, size: 16),
                          tooltip: AppStrings.phrase('Receipt', locale),
                          padding: EdgeInsets.zero,
                          constraints: const BoxConstraints(
                            minWidth: 28,
                            minHeight: 28,
                          ),
                          style: IconButton.styleFrom(
                            backgroundColor: accentColor.withValues(
                              alpha: 0.12,
                            ),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(6),
                            ),
                          ),
                          color: accentColor,
                        ),
                      ],
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

// ── EMPTY STATE VIEW ──
class _EmptyOrdersView extends StatelessWidget {
  final String locale;
  final bool isDark;
  final Color cardBg;
  final Color borderColor;
  final Color textPrimary;
  final Color textSecondary;
  final VoidCallback onOpenPos;

  const _EmptyOrdersView({
    required this.locale,
    required this.isDark,
    required this.cardBg,
    required this.borderColor,
    required this.textPrimary,
    required this.textSecondary,
    required this.onOpenPos,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return Container(
      padding: const EdgeInsets.all(36),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        children: [
          Icon(Icons.receipt_long_outlined, size: 44, color: textSecondary),
          const SizedBox(height: 12),
          Text(
            AppStrings.get('sales_history.empty_title', locale),
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.bold,
              color: textPrimary,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            AppStrings.phrase('Create new sales orders from the POS register', locale),
            style: TextStyle(fontSize: 11.5, color: textSecondary),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 16),
          ElevatedButton.icon(
            onPressed: onOpenPos,
            icon: const Icon(
              Icons.point_of_sale_rounded,
              color: Colors.white,
              size: 16,
            ),
            label: Text(
              AppStrings.phrase('Open POS Screen', locale),
              style: const TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.bold,
                fontSize: 12,
              ),
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFFF6D00),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(8),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _OrdersPaginationBar extends StatelessWidget {
  final int currentPage;
  final int totalPages;
  final int pageSize;
  final int totalItems;
  final int visibleCount;
  final String locale;
  final bool isDark;
  final bool isMobile;
  final Color cardBg;
  final Color borderColor;
  final Color textPrimary;
  final Color textSecondary;
  final Color accentColor;
  final ValueChanged<int> onPageChanged;
  final ValueChanged<int> onPageSizeChanged;

  const _OrdersPaginationBar({
    required this.currentPage,
    required this.totalPages,
    required this.pageSize,
    required this.totalItems,
    required this.visibleCount,
    required this.locale,
    required this.isDark,
    required this.isMobile,
    required this.cardBg,
    required this.borderColor,
    required this.textPrimary,
    required this.textSecondary,
    required this.accentColor,
    required this.onPageChanged,
    required this.onPageSizeChanged,
  });

  List<int?> _visiblePageTokens() {
    if (totalPages <= 5) {
      return List<int?>.generate(totalPages, (i) => i + 1);
    }
    final tokens = <int?>[1];
    final start = (currentPage - 1).clamp(2, totalPages - 1);
    final end = (currentPage + 1).clamp(2, totalPages - 1);
    if (start > 2) tokens.add(null); // ellipsis
    for (int p = start; p <= end; p++) {
      tokens.add(p);
    }
    if (end < totalPages - 1) tokens.add(null);
    tokens.add(totalPages);
    return tokens;
  }

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    final effectiveTotal = totalItems > 0 ? totalItems : visibleCount;
    final startIdx = visibleCount == 0 ? 0 : ((currentPage - 1) * pageSize) + 1;
    final endIdx = visibleCount == 0
        ? 0
        : (startIdx + visibleCount - 1).clamp(startIdx, effectiveTotal);

    final rangeText = AppStrings.get(
      'orders.pagination_range',
      locale,
      params: {
        'start': NumberUtils.toLocalized(startIdx, locale),
        'end': NumberUtils.toLocalized(endIdx, locale),
        'total': NumberUtils.toLocalized(effectiveTotal, locale),
      },
    );

    final pageTokens = _visiblePageTokens();

    final summaryRow = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Flexible(
          child: Text(
            rangeText,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: textSecondary,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Container(
          height: 30,
          padding: const EdgeInsets.symmetric(horizontal: 8),
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF1F1E26) : const Color(0xFFF8FAFC),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: borderColor),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<int>(
              value: const [10, 15, 25, 50].contains(pageSize) ? pageSize : 15,
              isDense: true,
              dropdownColor: cardBg,
              style: TextStyle(
                fontSize: 11.5,
                fontWeight: FontWeight.w700,
                color: textPrimary,
              ),
              items: const [10, 15, 25, 50]
                  .map(
                    (s) => DropdownMenuItem<int>(
                      value: s,
                      child: Text(
                        AppStrings.get(
                          'orders.per_page',
                          locale,
                          params: {'count': NumberUtils.toLocalized(s, locale)},
                        ),
                      ),
                    ),
                  )
                  .toList(),
              onChanged: (v) {
                if (v != null && v != pageSize) {
                  onPageSizeChanged(v);
                }
              },
            ),
          ),
        ),
      ],
    );

    final inactivePillBg = accentColor.withValues(alpha: isDark ? 0.16 : 0.09);

    final controlsRow = Center(
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            _PageNavButton(
              icon: Icons.chevron_left_rounded,
              label: AppStrings.phrase('Back', locale),
              iconFirst: true,
              enabled: currentPage > 1,
              textSecondary: textSecondary,
              accentColor: accentColor,
              onTap: () => onPageChanged(currentPage - 1),
            ),
            const SizedBox(width: 6),
            ...pageTokens.map((token) {
              if (token == null) {
                return Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: Text(
                    '...',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: textSecondary,
                    ),
                  ),
                );
              }
              final isSelected = token == currentPage;
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 3),
                child: InkWell(
                  onTap: isSelected ? null : () => onPageChanged(token),
                  borderRadius: BorderRadius.circular(8),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    height: 34,
                    constraints: const BoxConstraints(minWidth: 34),
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    decoration: BoxDecoration(
                      color: isSelected ? accentColor : inactivePillBg,
                      borderRadius: BorderRadius.circular(8),
                      boxShadow: isSelected
                          ? [
                              BoxShadow(
                                color: accentColor.withValues(alpha: 0.28),
                                blurRadius: 8,
                                offset: const Offset(0, 2),
                              ),
                            ]
                          : null,
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          NumberUtils.toLocalized(token, locale),
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w800,
                            color: isSelected
                                ? Colors.white
                                : (isDark ? Colors.white70 : accentColor),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }),
            const SizedBox(width: 6),
            _PageNavButton(
              icon: Icons.chevron_right_rounded,
              label: AppStrings.phrase('Next', locale),
              iconFirst: false,
              enabled: currentPage < totalPages,
              textSecondary: textSecondary,
              accentColor: accentColor,
              onTap: () => onPageChanged(currentPage + 1),
            ),
          ],
        ),
      ),
    );

    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: isMobile ? 12 : 16,
        vertical: 12,
      ),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.16 : 0.04),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: isMobile
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                summaryRow,
                const SizedBox(height: 12),
                controlsRow,
              ],
            )
          : Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Flexible(child: summaryRow),
                const SizedBox(width: 12),
                controlsRow,
              ],
            ),
    );
  }
}

class _PageNavButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool iconFirst;
  final bool enabled;
  final Color textSecondary;
  final Color accentColor;
  final VoidCallback onTap;

  const _PageNavButton({
    required this.icon,
    required this.label,
    required this.iconFirst,
    required this.enabled,
    required this.textSecondary,
    required this.accentColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    final color = enabled ? accentColor : textSecondary.withValues(alpha: 0.45);
    return InkWell(
      onTap: enabled ? onTap : null,
      borderRadius: BorderRadius.circular(8),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (iconFirst) ...[
              Icon(icon, size: 17, color: color),
              const SizedBox(width: 2),
            ],
            Text(
              label,
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: color,
              ),
            ),
            if (!iconFirst) ...[
              const SizedBox(width: 2),
              Icon(icon, size: 17, color: color),
            ],
          ],
        ),
      ),
    );
  }
}
