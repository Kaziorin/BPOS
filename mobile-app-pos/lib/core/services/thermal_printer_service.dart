import 'dart:convert';
import 'dart:io';
import 'package:flutter/services.dart';

class ReceiptLineItem {
  final String name;
  final int qty;
  final double unitPrice;
  final double lineTotal;

  const ReceiptLineItem({
    required this.name,
    required this.qty,
    required this.unitPrice,
    required this.lineTotal,
  });
}

class MobileReceiptData {
  final String storeName;
  final String? storeAddress;
  final String? storePhone;
  final String? vatNumber;
  final String invoiceNo;
  final String dateStr;
  final List<ReceiptLineItem> items;
  final double subtotal;
  final double vatAmount;
  final double discountTotal;
  final double netPayable;
  final double paidAmount;
  final double changeAmount;
  final String paymentMethod;
  final String? cardBrand;
  final String? cardLast4;
  final String currencyCode;
  final int decimalPlaces;
  final bool rtl;
  final bool autoKickDrawer;

  const MobileReceiptData({
    required this.storeName,
    this.storeAddress,
    this.storePhone,
    this.vatNumber,
    required this.invoiceNo,
    required this.dateStr,
    required this.items,
    required this.subtotal,
    required this.vatAmount,
    this.discountTotal = 0,
    required this.netPayable,
    required this.paidAmount,
    required this.changeAmount,
    required this.paymentMethod,
    this.cardBrand,
    this.cardLast4,
    this.currencyCode = 'USD',
    this.decimalPlaces = 2,
    this.rtl = false,
    this.autoKickDrawer = false,
  });
}

class ThermalPrinterService {
  static const MethodChannel _btChannel = MethodChannel('com.blueoceans.salepay/bluetooth_printer');

  /// Build raw ESC/POS bytes for 80mm or 58mm thermal printers.
  static Uint8List buildEscPosReceipt(
    MobileReceiptData data, {
    bool is58mm = false,
  }) {
    final bytes = <int>[];
    void addAll(List<int> b) => bytes.addAll(b);
    void addLine(String text) => bytes.addAll(utf8.encode('$text\n'));

    final width = is58mm ? 32 : 48;
    final divider = '-' * width;
    final dec = data.decimalPlaces;

    // 1. Initialize printer
    addAll([0x1B, 0x40]);
    if (data.rtl) {
      // Select Arabic PC864 code page
      addAll([0x1B, 0x74, 22]);
    }
    if (data.autoKickDrawer) {
      // Kick cash drawer solenoid pin 2
      addAll([0x1B, 0x70, 0x00, 0x19, 0xFA]);
    }

    // 2. Centered Header
    addAll([0x1B, 0x61, 0x01, 0x1B, 0x45, 0x01]);
    addLine(data.storeName);
    addAll([0x1B, 0x45, 0x00]);
    if (data.storeAddress != null && data.storeAddress!.isNotEmpty) {
      addLine(data.storeAddress!);
    }
    if (data.storePhone != null && data.storePhone!.isNotEmpty) {
      addLine('Tel: ${data.storePhone}');
    }
    if (data.vatNumber != null && data.vatNumber!.isNotEmpty) {
      addLine('VAT/TRN: ${data.vatNumber}');
    }
    addLine(divider);

    // 3. Body alignment (RTL right-align or LTR left-align)
    addAll([0x1B, 0x61, data.rtl ? 0x02 : 0x00]);
    addLine('Invoice: ${data.invoiceNo}');
    addLine('Date   : ${data.dateStr}');
    addLine(divider);

    for (final item in data.items) {
      final nm = item.name.length > 18 ? item.name.substring(0, 18) : item.name.padRight(18);
      final qty = '${item.qty}'.padLeft(3);
      final tot = '${data.currencyCode} ${item.lineTotal.toStringAsFixed(dec)}'.padLeft(10);
      addLine('$nm $qty $tot');
    }

    addLine(divider);
    addLine('Subtotal: ${data.currencyCode} ${data.subtotal.toStringAsFixed(dec)}');
    if (data.vatAmount > 0) {
      addLine('VAT/Tax : ${data.currencyCode} ${data.vatAmount.toStringAsFixed(dec)}');
    }
    if (data.discountTotal > 0) {
      addLine('Discount: -${data.currencyCode} ${data.discountTotal.toStringAsFixed(dec)}');
    }
    addAll([0x1B, 0x45, 0x01]);
    addLine('TOTAL   : ${data.currencyCode} ${data.netPayable.toStringAsFixed(dec)}');
    addAll([0x1B, 0x45, 0x00]);
    addLine('Paid (${data.paymentMethod}): ${data.currencyCode} ${data.paidAmount.toStringAsFixed(dec)}');
    if (data.cardLast4 != null && data.cardLast4!.isNotEmpty) {
      addLine('Card: ${(data.cardBrand ?? 'CARD').toUpperCase()} ****${data.cardLast4}');
    }
    if (data.changeAmount > 0) {
      addLine('Change  : ${data.currencyCode} ${data.changeAmount.toStringAsFixed(dec)}');
    }
    addLine(divider);
    addLine('');
    addLine('');

    // 4. Full Cut (GS V 0)
    addAll([0x1D, 0x56, 0x00]);
    return Uint8List.fromList(bytes);
  }

  /// Print directly over Wi-Fi / LAN (TCP port 9100) — 100% offline capable.
  static Future<bool> printViaWifi({
    required String host,
    int port = 9100,
    required Uint8List bytes,
    Duration timeout = const Duration(seconds: 4),
  }) async {
    Socket? socket;
    try {
      socket = await Socket.connect(host, port, timeout: timeout);
      socket.add(bytes);
      await socket.flush();
      return true;
    } catch (_) {
      return false;
    } finally {
      await socket?.close();
    }
  }

  /// Print over paired Bluetooth SPP printer via native platform channel.
  static Future<bool> printViaBluetooth({
    required String macAddress,
    required Uint8List bytes,
  }) async {
    try {
      final result = await _btChannel.invokeMethod<bool>('printBytes', {
        'address': macAddress,
        'bytes': bytes,
      });
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }
}
