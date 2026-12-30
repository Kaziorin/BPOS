import 'package:flutter/material.dart';
import '../localization/app_i18n.dart';

/// Shared feedback helpers when a POS product is out of stock or reaches its
/// maximum available quantity.
void showStockGuardMessage(
  BuildContext context, {
  required String name,
  required int stock,
  String? locale,
}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (messenger == null) return;

  final loc = locale ?? AppI18n.instance.activeLocale;
  final isOut = stock <= 0;
  final message = isOut
      ? AppI18n.instance.t('stock.out_of_stock', locale: loc, params: {'name': name})
      : AppI18n.instance.t(
          'stock.max_reached',
          locale: loc,
          params: {'name': name, 'stock': stock},
        );

  messenger
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        behavior: SnackBarBehavior.floating,
        duration: const Duration(seconds: 2),
        backgroundColor: isOut ? const Color(0xFFDC2626) : const Color(0xFFD97706),
        content: Row(
          children: [
            Icon(
              isOut ? Icons.block_rounded : Icons.inventory_2_outlined,
              color: Colors.white,
              size: 18,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                message,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
      ),
    );
}

/// Shared floating error banner when POS checkout / payment confirmation fails.
void showCheckoutErrorMessage(
  BuildContext context, {
  required Object error,
  String? locale,
}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (messenger == null) return;

  final loc = locale ?? AppI18n.instance.activeLocale;
  final raw = error.toString().replaceFirst('Exception: ', '').trim();
  final message = raw.isEmpty
      ? AppI18n.instance.t('checkout.unable_to_complete', locale: loc)
      : raw;

  messenger
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        behavior: SnackBarBehavior.floating,
        duration: const Duration(seconds: 3),
        backgroundColor: const Color(0xFFDC2626),
        content: Row(
          children: [
            const Icon(Icons.error_outline_rounded, color: Colors.white, size: 18),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                message,
                maxLines: 3,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
      ),
    );
}
