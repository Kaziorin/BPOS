import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../core/theme/theme_extensions.dart';
import '../../../core/widgets/stock_feedback.dart';
import '../providers/pharmacy_provider.dart';
import '../models/medicine_model.dart';

import '../../../core/localization/app_strings.dart';
import '../../../core/localization/app_i18n.dart';
import '../../../core/providers/app_provider.dart';
class FrequentlySoldSection extends StatelessWidget {
  const FrequentlySoldSection({super.key});

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24.0),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  const Icon(Icons.local_fire_department_rounded, color: Colors.orange, size: 20),
                  const SizedBox(width: 8),
                  Text(
                    AppI18n.instance.tPhrase('Frequently Sold'),
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: context.textPrimary,
                    ),
                  ),
                ],
              ),
              Icon(Icons.settings_outlined, color: context.textSecondary, size: 20),
            ],
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          height: 180,
          child: Consumer<PharmacyProvider>(
            builder: (context, provider, _) {
              final items = provider.frequentlySold;
              return ScrollConfiguration(
                behavior: ScrollConfiguration.of(context).copyWith(
                  dragDevices: {
                    PointerDeviceKind.touch,
                    PointerDeviceKind.mouse,
                    PointerDeviceKind.trackpad,
                    PointerDeviceKind.stylus,
                  },
                ),
                child: ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 24.0),
                  scrollDirection: Axis.horizontal,
                  itemCount: items.length,
                  physics: const BouncingScrollPhysics(),
                  separatorBuilder: (context, index) => const SizedBox(width: 12),
                  itemBuilder: (context, index) {
                    return _MedicineCard(medicine: items[index]);
                  },
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}


class _MedicineCard extends StatelessWidget {
  final MedicineModel medicine;
  
  const _MedicineCard({required this.medicine});

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return Container(
      width: 130,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: context.isDark ? context.cardBg : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: context.isDark ? context.dividerColor : Colors.grey.withValues(alpha: 0.2),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Image
          Expanded(
            child: Center(
              child: Container(
                width: 60,
                height: 60,
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: medicine.imagePath.startsWith('http')
                    ? Image.network(
                        medicine.imagePath,
                        fit: BoxFit.contain,
                        errorBuilder: (context, error, stackTrace) =>
                            Icon(Icons.medication_rounded, color: Colors.blue.shade400, size: 32),
                      )
                    : Image.asset(
                        medicine.imagePath,
                        fit: BoxFit.contain,
                        errorBuilder: (context, error, stackTrace) =>
                            Icon(Icons.medication_rounded, color: Colors.blue.shade400, size: 32),
                      ),

              ),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            medicine.name,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: context.textPrimary,
            ),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          Text(
            medicine.genericName,
            style: TextStyle(
              fontSize: 11,
              color: context.textSecondary,
            ),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '${AppStrings.currency} ${medicine.price.toStringAsFixed(2)}',
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF009688), // Teal color
                ),
              ),
              InkWell(
                onTap: () {
                  final outOfStock =
                      medicine.trackInventory && medicine.stock <= 0;
                  if (outOfStock ||
                      !context.read<PharmacyProvider>().addToCart(medicine)) {
                    showStockGuardMessage(
                      context,
                      name: medicine.name,
                      stock: medicine.stock,
                    );
                  }
                },
                child: Container(
                  padding: const EdgeInsets.all(4),
                  decoration: BoxDecoration(
                    color: (medicine.trackInventory && medicine.stock <= 0)
                        ? Colors.grey.shade400
                        : const Color(0xFF009688),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    (medicine.trackInventory && medicine.stock <= 0)
                        ? Icons.block_rounded
                        : Icons.add_rounded,
                    color: Colors.white,
                    size: 16,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}