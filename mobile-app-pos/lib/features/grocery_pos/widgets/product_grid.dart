import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../core/localization/app_strings.dart';
import '../../../core/providers/app_provider.dart';
import '../../../core/utils/number_utils.dart';
import '../../../core/widgets/stock_feedback.dart';
import '../models/grocery_product.dart';
import '../providers/grocery_provider.dart';
import '../theme/grocery_colors.dart';
import 'dialogs/grocery_dialogs.dart';
import '../../../core/localization/app_i18n.dart';

class ProductGrid extends StatelessWidget {
  const ProductGrid({super.key});

  @override
  Widget build(BuildContext context) {
    final locale = context.watch<AppProvider>().locale;
    final isDark = context.watch<AppProvider>().isDarkMode;
    final products = context.watch<GroceryProvider>().filteredProducts;
    final width = MediaQuery.of(context).size.width;

    int crossAxisCount;
    if (width >= 1400) {
      crossAxisCount = 6;
    } else if (width >= 1100) {
      crossAxisCount = 5;
    } else if (width >= 800) {
      crossAxisCount = 4;
    } else if (width >= 500) {
      crossAxisCount = 3;
    } else {
      crossAxisCount = 2;
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 10),
          child: Row(
            children: [
              Text(
                AppStrings.get('top_products', locale),
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: GroceryColors.textPrimary(isDark),
                ),
              ),
              const Spacer(),
              InkWell(
                onTap: () {
                  final provider = context.read<GroceryProvider>();
                  showDialog(
                    context: context,
                    builder: (_) => ChangeNotifierProvider.value(
                      value: provider,
                      child: GroceryProductListDialog(
                        titleKey: 'top_products',
                        products: provider.allProducts,
                      ),
                    ),
                  );
                },
                child: Text(
                  AppStrings.get('view_all', locale),
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: GroceryColors.primary,
                  ),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            color: GroceryColors.primary,
            onRefresh: () => context.read<GroceryProvider>().loadProducts(businessType: 'grocery'),
            child: products.isEmpty
                ? LayoutBuilder(
                    builder: (context, constraints) => SingleChildScrollView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      child: ConstrainedBox(
                        constraints: BoxConstraints(minHeight: constraints.maxHeight),
                        child: Center(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.inventory_2_outlined, size: 44, color: GroceryColors.textSecondary(isDark)),
                              const SizedBox(height: 8),
                              Text(
                                AppI18n.instance.tPhrase('No products found'),
                                style: TextStyle(
                                  fontWeight: FontWeight.w600,
                                  color: GroceryColors.textSecondary(isDark),
                                ),
                              ),
                              const SizedBox(height: 6),
                              TextButton.icon(
                                onPressed: () => context.read<GroceryProvider>().loadProducts(businessType: 'grocery'),
                                icon: const Icon(Icons.refresh_rounded, size: 16),
                                label: Text(AppI18n.instance.tPhrase('Refresh')),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  )
                : GridView.builder(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                    gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: crossAxisCount,
                      crossAxisSpacing: 12,
                      mainAxisSpacing: 12,
                      childAspectRatio: 0.72,
                    ),
                    itemCount: products.length,
                    itemBuilder: (context, index) {
                      return _ProductCard(
                        product: products[index],
                        locale: locale,
                        isDark: isDark,
                        index: index,
                      );
                    },
                  ),
          ),
        ),
      ],
    );
  }
}

class _ProductCard extends StatefulWidget {
  final GroceryProduct product;
  final String locale;
  final bool isDark;
  final int index;

  const _ProductCard({
    required this.product,
    required this.locale,
    required this.isDark,
    required this.index,
  });

  @override
  State<_ProductCard> createState() => _ProductCardState();
}

class _ProductCardState extends State<_ProductCard>
    with SingleTickerProviderStateMixin {
  bool _hovered = false;
  late AnimationController _ctrl;
  late Animation<double> _scale;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(
      vsync: this,
      duration: Duration(milliseconds: 280 + (widget.index % 6) * 40),
    );
    _scale = CurvedAnimation(parent: _ctrl, curve: Curves.easeOutBack);
    _ctrl.forward();
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Color get _bgTint {
    switch (widget.product.colorHint) {
      case ColorHint.green:
        return const Color(0xFFE8F8EE);
      case ColorHint.red:
        return const Color(0xFFFDE8E8);
      case ColorHint.yellow:
        return const Color(0xFFFFF8E1);
      case ColorHint.orange:
        return const Color(0xFFFFF0E0);
      case ColorHint.brown:
        return const Color(0xFFF5EDE4);
      case ColorHint.blue:
        return const Color(0xFFE8F1FE);
      case ColorHint.purple:
        return const Color(0xFFF3E8FD);
      case ColorHint.teal:
        return const Color(0xFFE0F7F5);
    }
  }

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    final p = widget.product;
    final isDark = widget.isDark;

    return ScaleTransition(
      scale: _scale,
      child: MouseRegion(
        onEnter: (_) => setState(() => _hovered = true),
        onExit: (_) => setState(() => _hovered = false),
        child: AnimatedScale(
          scale: _hovered ? 1.03 : 1.0,
          duration: const Duration(milliseconds: 180),
          curve: Curves.easeOutCubic,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            decoration: BoxDecoration(
              color: isDark ? GroceryColors.inputBg(true) : Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: _hovered
                    ? GroceryColors.primary.withValues(alpha: 0.4)
                    : GroceryColors.border(isDark),
              ),
              boxShadow: _hovered
                  ? [
                      BoxShadow(
                        color: GroceryColors.primary.withValues(alpha: 0.2),
                        blurRadius: 16,
                        offset: const Offset(0, 8),
                      ),
                    ]
                  : GroceryColors.elevatedShadow(isDark),
            ),
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                borderRadius: BorderRadius.circular(16),
                onTap: () {
                  final isOutOfStock = p.trackInventory && p.stock <= 0;
                  if (isOutOfStock || !context.read<GroceryProvider>().addToCart(p)) {
                    showStockGuardMessage(
                      context,
                      name: p.localizedName(widget.locale),
                      stock: p.stock,
                      locale: widget.locale,
                    );
                  }
                },
                child: Padding(
                  padding: const EdgeInsets.all(10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Image + stock badge
                      Expanded(
                        child: Stack(
                          children: [
                            Container(
                              width: double.infinity,
                              height: double.infinity,
                              decoration: BoxDecoration(
                                color: isDark
                                    ? GroceryColors.primary.withValues(alpha: 0.08)
                                    : _bgTint,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(12),
                                child: CachedNetworkImage(
                                  imageUrl: p.imageUrl,
                                  fit: BoxFit.cover,
                                  placeholder: (_, _) => Center(
                                    child: Text(p.emoji, style: const TextStyle(fontSize: 36)),
                                  ),
                                  errorWidget: (_, _, _) => Center(
                                    child: Text(p.emoji, style: const TextStyle(fontSize: 36)),
                                  ),
                                ),
                              ),
                            ),
                            if (p.trackInventory)
                              Positioned(
                                top: 6,
                                left: 6,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: p.stock <= 0
                                        ? const Color(0xFFEF4444)
                                        : (p.stock <= 5
                                            ? const Color(0xFFF59E0B)
                                            : const Color(0xFF10B981)),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    p.stock <= 0
                                        ? AppStrings.phrase('Out of Stock', widget.locale)
                                        : NumberUtils.toLocalized(p.stock, widget.locale),
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 9.5,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        p.localizedName(widget.locale),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: GroceryColors.textPrimary(isDark),
                        ),
                      ),
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              p.localizedUnit(widget.locale),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 10,
                                color: GroceryColors.textSecondary(isDark),
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ),
                          if (p.trackInventory && p.stock <= 0)
                            Text(
                              AppStrings.phrase('Out of Stock', widget.locale),
                              style: const TextStyle(
                                fontSize: 9.5,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFFEF4444),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${AppStrings.currency} ${NumberUtils.toLocalized(p.price.toStringAsFixed(2), widget.locale)}',
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w900,
                                color: GroceryColors.primaryDark,
                              ),
                            ),
                          ),
                          // + button
                          Container(
                            width: 28,
                            height: 28,
                            decoration: BoxDecoration(
                              color: (p.trackInventory && p.stock <= 0) ? Colors.grey.shade400 : null,
                              gradient: (p.trackInventory && p.stock <= 0)
                                  ? null
                                  : GroceryColors.primaryGradient,
                              borderRadius: BorderRadius.circular(8),
                              boxShadow: (p.trackInventory && p.stock <= 0)
                                  ? null
                                  : [
                                      BoxShadow(
                                        color: GroceryColors.primary.withValues(alpha: 0.4),
                                        blurRadius: 6,
                                        offset: const Offset(0, 2),
                                      ),
                                    ],
                            ),
                            child: Icon(
                              (p.trackInventory && p.stock <= 0)
                                  ? Icons.block_rounded
                                  : Icons.add_rounded,
                              color: Colors.white,
                              size: 18,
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
        ),
      ),
    );
  }
}
