import 'package:flutter/material.dart';

/// Shared feedback helpers when a POS product is out of stock or reaches its
/// maximum available quantity.
void showStockGuardMessage(
  BuildContext context, {
  required String name,
  required int stock,
  bool isBn = false,
}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (messenger == null) return;

  final isOut = stock <= 0;
  final message = isOut
      ? (isBn ? '$name স্টকে নেই' : '$name is out of stock')
      : (isBn
          ? '$name এর সর্বোচ্চ স্টক ($stock) পূর্ণ হয়েছে'
          : 'Max available stock ($stock) reached for $name');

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
  bool isBn = false,
}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (messenger == null) return;
  final raw = error.toString().replaceFirst('Exception: ', '').trim();
  final message = raw.isEmpty
      ? (isBn ? 'বিক্রয় সম্পন্ন করা যায়নি' : 'Unable to complete sale')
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
