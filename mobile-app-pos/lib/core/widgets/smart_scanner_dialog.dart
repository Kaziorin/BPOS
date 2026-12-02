import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:provider/provider.dart';
import '../localization/app_strings.dart';
import '../providers/app_provider.dart';
import '../theme/theme_extensions.dart';
import '../utils/number_utils.dart';

/// Parsed fields extracted from any barcode, SKU, JSON QR, URL QR, or
/// prefixed QR string scanned at a POS terminal.
class ParsedScanPayload {
  final String raw;
  final String lookupCode;
  final String? couponCode;
  final double? discountPercent;
  final String? tableCode;

  const ParsedScanPayload({
    required this.raw,
    required this.lookupCode,
    this.couponCode,
    this.discountPercent,
    this.tableCode,
  });

  /// Parses raw camera/HID barcode or QR payloads uniformly across POS screens.
  static ParsedScanPayload parse(String rawInput) {
    final trimmed = rawInput.trim();
    if (trimmed.isEmpty) {
      return const ParsedScanPayload(raw: '', lookupCode: '');
    }

    String lookupCode = trimmed;
    String? couponCode;
    double? discountPercent;
    String? tableCode;

    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        final decoded = jsonDecode(trimmed);
        if (decoded is Map) {
          final tableVal =
              decoded['table'] ?? decoded['tableNo'] ?? decoded['tableNumber'];
          if (tableVal != null && tableVal.toString().trim().isNotEmpty) {
            tableCode = tableVal.toString().trim();
          }
          final pctVal = decoded['discount'] ?? decoded['discountPercent'];
          if (pctVal != null) {
            discountPercent = double.tryParse(pctVal.toString());
          }
          final promoVal =
              decoded['coupon'] ?? decoded['couponCode'] ?? decoded['promo'];
          if (promoVal != null && promoVal.toString().trim().isNotEmpty) {
            couponCode = promoVal.toString().trim();
            discountPercent ??= parsePromoPercent(couponCode);
          }
          final prodVal =
              decoded['barcode'] ??
              decoded['sku'] ??
              decoded['productId'] ??
              decoded['id'] ??
              decoded['medicine'] ??
              decoded['item'] ??
              decoded['code'];
          if (prodVal != null && prodVal.toString().trim().isNotEmpty) {
            lookupCode = prodVal.toString().trim();
          }
        }
      } catch (_) {}
    } else if (trimmed.contains('://') || trimmed.contains('?')) {
      final uri = Uri.tryParse(trimmed);
      if (uri != null && uri.queryParameters.isNotEmpty) {
        final qp = uri.queryParameters;
        final tableVal = qp['table'] ?? qp['tableNo'];
        if (tableVal != null && tableVal.trim().isNotEmpty) {
          tableCode = tableVal.trim();
        }
        final pctVal = qp['discount'];
        if (pctVal != null) {
          discountPercent = double.tryParse(pctVal);
        }
        final promoVal = qp['coupon'] ?? qp['promo'];
        if (promoVal != null && promoVal.trim().isNotEmpty) {
          couponCode = promoVal.trim();
          discountPercent ??= parsePromoPercent(couponCode);
        }
        final prodVal = qp['barcode'] ?? qp['sku'] ?? qp['code'] ?? qp['id'];
        if (prodVal != null && prodVal.trim().isNotEmpty) {
          lookupCode = prodVal.trim();
        }
      }
    } else {
      final upper = trimmed.toUpperCase();
      if (upper.startsWith('TABLE:')) {
        tableCode = trimmed.substring(6).trim();
      } else if (upper.startsWith('DISCOUNT:')) {
        discountPercent = double.tryParse(trimmed.substring(9).trim());
      } else if (upper.startsWith('COUPON:') || upper.startsWith('PROMO:')) {
        couponCode = trimmed.substring(trimmed.indexOf(':') + 1).trim();
        discountPercent = parsePromoPercent(couponCode);
      } else if (upper.startsWith('BARCODE:') ||
          upper.startsWith('SKU:') ||
          upper.startsWith('ITEM:') ||
          upper.startsWith('PRODUCT:') ||
          upper.startsWith('MEDICINE:')) {
        lookupCode = trimmed.substring(trimmed.indexOf(':') + 1).trim();
      } else {
        final promoPct = parsePromoPercent(trimmed);
        if (promoPct != null) {
          couponCode = upper;
          discountPercent = promoPct;
        }
      }
    }

    return ParsedScanPayload(
      raw: trimmed,
      lookupCode: lookupCode,
      couponCode: couponCode,
      discountPercent: discountPercent,
      tableCode: tableCode,
    );
  }

  /// Maps standard promo/coupon QR codes to their percentage discount.
  static double? parsePromoPercent(String code) {
    switch (code.trim().toUpperCase()) {
      case 'SAVE5':
      case 'FRESH5':
      case 'PHARMA5':
        return 5.0;
      case 'SAVE10':
      case 'PHARMA10':
        return 10.0;
      case 'SAVE15':
        return 15.0;
      case 'SAVE20':
      case 'WELCOME20':
        return 20.0;
      default:
        return null;
    }
  }
}

/// Result returned by a POS provider after processing a scanned QR/barcode.
class SmartScanOutcome {
  final bool isSuccess;
  final String rawCode;
  final String messageEn;
  final String messageBn;

  const SmartScanOutcome({
    required this.isSuccess,
    required this.rawCode,
    required this.messageEn,
    required this.messageBn,
  });

  /// Returns the localized confirmation or error message.
  String message(String locale) => locale == 'bn' ? messageBn : messageEn;
}

/// Quick-test sample chip shown in the USB / Manual tab of [SmartScannerDialog].
class SmartScannerQuickChip {
  final IconData icon;
  final Color color;
  final String code;
  final String label;

  const SmartScannerQuickChip({
    required this.icon,
    required this.color,
    required this.code,
    required this.label,
  });
}

/// Reusable Live Camera (`MobileScanner`) + USB/Bluetooth HID & Manual barcode/QR
/// scanner dialog shared across POS terminals.
class SmartScannerDialog extends StatefulWidget {
  final Color accentColor;
  final String titleEn;
  final String titleBn;
  final String subtitleEn;
  final String subtitleBn;
  final String inputHintEn;
  final String inputHintBn;
  final Future<SmartScanOutcome> Function(String code) onScan;
  final void Function(String code) onFallbackSearch;
  final int Function(BuildContext context)? cartCountBuilder;
  final List<SmartScannerQuickChip> quickChips;

  const SmartScannerDialog({
    super.key,
    required this.accentColor,
    required this.titleEn,
    required this.titleBn,
    required this.subtitleEn,
    required this.subtitleBn,
    required this.inputHintEn,
    required this.inputHintBn,
    required this.onScan,
    required this.onFallbackSearch,
    this.cartCountBuilder,
    this.quickChips = const [],
  });

  @override
  State<SmartScannerDialog> createState() => _SmartScannerDialogState();
}

class _SmartScannerDialogState extends State<SmartScannerDialog>
    with SingleTickerProviderStateMixin {
  MobileScannerController? _cameraController;
  late final AnimationController _laserCtrl;
  final TextEditingController _manualCtrl = TextEditingController();
  final FocusNode _manualFocus = FocusNode();

  bool _useCamera = true;
  bool _continuousScan = true;
  bool _torchOn = false;
  bool _isProcessing = false;
  SmartScanOutcome? _lastResult;
  String? _lastScannedRaw;
  DateTime? _lastScanTime;

  @override
  void initState() {
    super.initState();
    _laserCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1700),
    )..repeat(reverse: true);
    _initCameraController();
  }

  void _initCameraController() {
    _cameraController?.dispose();
    _cameraController = MobileScannerController(
      detectionSpeed: DetectionSpeed.normal,
      facing: CameraFacing.back,
      torchEnabled: false,
    );
  }

  @override
  void dispose() {
    _laserCtrl.dispose();
    _cameraController?.dispose();
    _manualCtrl.dispose();
    _manualFocus.dispose();
    super.dispose();
  }

  Future<void> _handleCode(String rawCode, {bool fromCamera = false}) async {
    final code = rawCode.trim();
    if (code.isEmpty || _isProcessing) {
      return;
    }

    // Cooldown prevents duplicate fires while holding a barcode under camera.
    if (fromCamera &&
        _lastScannedRaw == code &&
        _lastScanTime != null &&
        DateTime.now().difference(_lastScanTime!) <
            const Duration(milliseconds: 1500)) {
      return;
    }

    _lastScannedRaw = code;
    _lastScanTime = DateTime.now();

    setState(() => _isProcessing = true);
    final result = await widget.onScan(code);
    if (!mounted) {
      return;
    }

    if (result.isSuccess) {
      HapticFeedback.mediumImpact();
    } else {
      HapticFeedback.heavyImpact();
    }

    setState(() {
      _isProcessing = false;
      _lastResult = result;
    });

    if (!fromCamera) {
      _manualCtrl.clear();
      if (_continuousScan) {
        _manualFocus.requestFocus();
      }
    }

    if (result.isSuccess && !_continuousScan) {
      final locale = context.read<AppProvider>().locale;
      Navigator.of(context).pop(result);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(result.message(locale)),
          backgroundColor: const Color(0xFF10B981),
          behavior: SnackBarBehavior.floating,
          duration: const Duration(seconds: 2),
        ),
      );
    }
  }

  void _switchMode(bool cameraMode) {
    if (_useCamera == cameraMode) {
      return;
    }
    setState(() {
      _useCamera = cameraMode;
      _torchOn = false;
    });
    if (cameraMode) {
      _initCameraController();
    } else {
      _cameraController?.dispose();
      _cameraController = null;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          _manualFocus.requestFocus();
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final locale = context.watch<AppProvider>().locale;
    final isBn = locale == 'bn';
    final isDark = context.isDark;
    final accent = widget.accentColor;
    final screenW = MediaQuery.of(context).size.width;
    final dialogW = screenW < 440 ? screenW - 32 : 410.0;
    final cartCount = widget.cartCountBuilder?.call(context) ?? 0;

    return Dialog(
      backgroundColor: context.cardBg,
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: dialogW),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(18),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // ── HEADER ──
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: accent.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(11),
                    ),
                    child: Icon(
                      Icons.qr_code_scanner_rounded,
                      color: accent,
                      size: 20,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isBn ? widget.titleBn : widget.titleEn,
                          style: TextStyle(
                            fontSize: 15.5,
                            fontWeight: FontWeight.w900,
                            color: context.textPrimary,
                          ),
                        ),
                        Text(
                          isBn ? widget.subtitleBn : widget.subtitleEn,
                          style: TextStyle(
                            fontSize: 11,
                            color: context.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (cartCount > 0)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFF10B981).withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.shopping_cart_rounded,
                            size: 13,
                            color: Color(0xFF059669),
                          ),
                          const SizedBox(width: 4),
                          Text(
                            NumberUtils.toLocalized(cartCount, locale),
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w900,
                              color: Color(0xFF059669),
                            ),
                          ),
                        ],
                      ),
                    ),
                  IconButton(
                    icon: Icon(
                      Icons.close_rounded,
                      color: context.textSecondary,
                      size: 20,
                    ),
                    onPressed: () => Navigator.of(context).pop(),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(
                      minWidth: 32,
                      minHeight: 32,
                    ),
                  ),
                ],
              ),

              const SizedBox(height: 12),

              // ── MODE SWITCHER: CAMERA vs USB / MANUAL ──
              Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: isDark
                      ? Colors.white.withValues(alpha: 0.06)
                      : Colors.grey.shade100,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: _ScannerModeTab(
                        icon: Icons.camera_alt_rounded,
                        label: isBn ? 'লাইভ ক্যামেরা' : 'Live Camera',
                        selected: _useCamera,
                        accentColor: accent,
                        onTap: () => _switchMode(true),
                      ),
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: _ScannerModeTab(
                        icon: Icons.keyboard_alt_rounded,
                        label: isBn ? 'USB / ম্যানুয়াল' : 'USB / Manual',
                        selected: !_useCamera,
                        accentColor: accent,
                        onTap: () => _switchMode(false),
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 12),

              // ── LIVE CAMERA VIEWFINDER OR USB/MANUAL INPUT ──
              if (_useCamera)
                ClipRRect(
                  borderRadius: BorderRadius.circular(16),
                  child: SizedBox(
                    height: 230,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        Container(color: const Color(0xFF0F172A)),
                        if (_cameraController != null)
                          MobileScanner(
                            controller: _cameraController!,
                            onDetect: (capture) {
                              for (final barcode in capture.barcodes) {
                                final raw = barcode.rawValue;
                                if (raw != null && raw.trim().isNotEmpty) {
                                  _handleCode(raw, fromCamera: true);
                                  break;
                                }
                              }
                            },
                            errorBuilder: (ctx, error) {
                              return Container(
                                color: const Color(0xFF0F172A),
                                padding: const EdgeInsets.all(18),
                                child: Column(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    const Icon(
                                      Icons.videocam_off_rounded,
                                      color: Colors.white70,
                                      size: 36,
                                    ),
                                    const SizedBox(height: 8),
                                    Text(
                                      isBn
                                          ? 'ক্যামেরা চালু করা যায়নি (${error.errorCode.name})'
                                          : 'Camera unavailable (${error.errorCode.name})',
                                      textAlign: TextAlign.center,
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      isBn
                                          ? 'USB স্ক্যানার বা কোড টাইপ করতে নিচের বাটনে ট্যাপ করুন'
                                          : 'Use USB scanner or manual barcode entry below',
                                      textAlign: TextAlign.center,
                                      style: const TextStyle(
                                        color: Colors.white60,
                                        fontSize: 11,
                                      ),
                                    ),
                                    const SizedBox(height: 12),
                                    FilledButton.icon(
                                      style: FilledButton.styleFrom(
                                        backgroundColor: accent,
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                      ),
                                      onPressed: () => _switchMode(false),
                                      icon: const Icon(
                                        Icons.keyboard_alt_rounded,
                                        size: 16,
                                      ),
                                      label: Text(
                                        isBn
                                            ? 'USB / ম্যানুয়াল মোড'
                                            : 'Switch to USB / Manual',
                                        style: const TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),

                        // Center Viewfinder Frame + Animated Laser Sweep
                        IgnorePointer(
                          child: Center(
                            child: SizedBox(
                              width: 196,
                              height: 146,
                              child: Stack(
                                children: [
                                  Container(
                                    decoration: BoxDecoration(
                                      borderRadius: BorderRadius.circular(14),
                                      border: Border.all(
                                        color: accent,
                                        width: 2.2,
                                      ),
                                    ),
                                  ),
                                  AnimatedBuilder(
                                    animation: _laserCtrl,
                                    builder: (_, _) {
                                      return Positioned(
                                        top: 10 + (_laserCtrl.value * 124),
                                        left: 10,
                                        right: 10,
                                        child: Container(
                                          height: 2.2,
                                          decoration: BoxDecoration(
                                            color: accent,
                                            boxShadow: [
                                              BoxShadow(
                                                color: accent.withValues(
                                                  alpha: 0.7,
                                                ),
                                                blurRadius: 8,
                                              ),
                                            ],
                                          ),
                                        ),
                                      );
                                    },
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),

                        // Camera Controls: Torch + Flip
                        Positioned(
                          top: 8,
                          right: 8,
                          child: Row(
                            children: [
                              _CameraOverlayBtn(
                                icon: _torchOn
                                    ? Icons.flash_on_rounded
                                    : Icons.flash_off_rounded,
                                active: _torchOn,
                                accentColor: accent,
                                onTap: () async {
                                  await _cameraController?.toggleTorch();
                                  if (mounted) {
                                    setState(() => _torchOn = !_torchOn);
                                  }
                                },
                              ),
                              const SizedBox(width: 6),
                              _CameraOverlayBtn(
                                icon: Icons.cameraswitch_rounded,
                                accentColor: accent,
                                onTap: () => _cameraController?.switchCamera(),
                              ),
                            ],
                          ),
                        ),

                        if (_isProcessing)
                          Container(
                            color: Colors.black38,
                            child: Center(
                              child: CircularProgressIndicator(color: accent),
                            ),
                          ),
                      ],
                    ),
                  ),
                )
              else
                Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _manualCtrl,
                            focusNode: _manualFocus,
                            autofocus: true,
                            textInputAction: TextInputAction.search,
                            onSubmitted: (val) => _handleCode(val),
                            decoration: InputDecoration(
                              prefixIcon: Icon(
                                Icons.qr_code_2_rounded,
                                color: accent,
                                size: 20,
                              ),
                              hintText: isBn
                                  ? widget.inputHintBn
                                  : widget.inputHintEn,
                              hintStyle: const TextStyle(fontSize: 12),
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 12,
                              ),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: BorderSide(
                                  color: accent,
                                  width: 1.6,
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        SizedBox(
                          height: 46,
                          child: FilledButton(
                            style: FilledButton.styleFrom(
                              backgroundColor: accent,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                              ),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            onPressed: _isProcessing
                                ? null
                                : () => _handleCode(_manualCtrl.text),
                            child: _isProcessing
                                ? const SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: Colors.white,
                                    ),
                                  )
                                : Text(
                                    isBn ? 'যোগ' : 'Scan',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      isBn
                          ? 'USB / Bluetooth বারকোড স্ক্যানার দিয়ে সরাসরি স্ক্যান করলেই অটো কার্টে যোগ হবে।'
                          : 'USB / Bluetooth HID barcode scanners auto-submit directly into cart.',
                      style: TextStyle(
                        fontSize: 11,
                        color: context.textSecondary,
                      ),
                    ),
                    if (widget.quickChips.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: widget.quickChips.map((chip) {
                          return ActionChip(
                            avatar: Icon(
                              chip.icon,
                              size: 13,
                              color: chip.color,
                            ),
                            label: Text(
                              chip.label,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 11),
                            ),
                            onPressed: () => _handleCode(chip.code),
                            visualDensity: VisualDensity.compact,
                          );
                        }).toList(),
                      ),
                    ],
                  ],
                ),

              // ── LIVE SCAN RESULT BANNER ──
              if (_lastResult != null) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    color: _lastResult!.isSuccess
                        ? const Color(0xFF10B981).withValues(alpha: 0.12)
                        : const Color(0xFFEF4444).withValues(alpha: 0.10),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: _lastResult!.isSuccess
                          ? const Color(0xFF10B981).withValues(alpha: 0.35)
                          : const Color(0xFFEF4444).withValues(alpha: 0.35),
                    ),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        _lastResult!.isSuccess
                            ? Icons.check_circle_rounded
                            : Icons.error_outline_rounded,
                        size: 19,
                        color: _lastResult!.isSuccess
                            ? const Color(0xFF059669)
                            : const Color(0xFFDC2626),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          _lastResult!.message(locale),
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: _lastResult!.isSuccess
                                ? (isDark
                                    ? const Color(0xFF6EE7B7)
                                    : const Color(0xFF065F46))
                                : (isDark
                                    ? const Color(0xFFFCA5A5)
                                    : const Color(0xFF991B1B)),
                          ),
                        ),
                      ),
                      if (!_lastResult!.isSuccess &&
                          _lastResult!.rawCode.isNotEmpty)
                        TextButton(
                          onPressed: () {
                            widget.onFallbackSearch(_lastResult!.rawCode);
                            Navigator.of(context).pop();
                          },
                          style: TextButton.styleFrom(
                            padding: const EdgeInsets.symmetric(horizontal: 8),
                            minimumSize: Size.zero,
                          ),
                          child: Text(
                            isBn ? 'খুঁজুন' : 'Search',
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w800,
                              color: accent,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ],

              const SizedBox(height: 12),

              // ── FOOTER: CONTINUOUS MULTI-SCAN TOGGLE + DONE ──
              Row(
                children: [
                  InkWell(
                    onTap: () =>
                        setState(() => _continuousScan = !_continuousScan),
                    borderRadius: BorderRadius.circular(8),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        SizedBox(
                          width: 20,
                          height: 20,
                          child: Checkbox(
                            value: _continuousScan,
                            activeColor: accent,
                            onChanged: (v) => setState(
                              () => _continuousScan = v ?? true,
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          isBn ? 'একাধিক স্ক্যান চালু' : 'Keep scanning',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: context.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const Spacer(),
                  FilledButton(
                    style: FilledButton.styleFrom(
                      backgroundColor: accent,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    onPressed: () => Navigator.of(context).pop(),
                    child: Text(
                      AppStrings.get('done', locale),
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ScannerModeTab extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool selected;
  final Color accentColor;
  final VoidCallback onTap;

  const _ScannerModeTab({
    required this.icon,
    required this.label,
    required this.selected,
    required this.accentColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(9),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 10),
        decoration: BoxDecoration(
          color: selected ? accentColor : Colors.transparent,
          borderRadius: BorderRadius.circular(9),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 15,
              color: selected ? Colors.white : context.textSecondary,
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: selected ? Colors.white : context.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CameraOverlayBtn extends StatelessWidget {
  final IconData icon;
  final bool active;
  final Color accentColor;
  final VoidCallback onTap;

  const _CameraOverlayBtn({
    required this.icon,
    this.active = false,
    required this.accentColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: active ? accentColor : Colors.black.withValues(alpha: 0.55),
      shape: const CircleBorder(),
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: Padding(
          padding: const EdgeInsets.all(8),
          child: Icon(icon, color: Colors.white, size: 18),
        ),
      ),
    );
  }
}
