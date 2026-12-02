import 'dart:io';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../core/services/thermal_printer_service.dart';

Future<String> exportCsvFile(String csvContent, String fileName) async {
  try {
    final downloadDir = Directory('/storage/emulated/0/Download');
    if (await downloadDir.exists()) {
      final file = File('${downloadDir.path}/$fileName');
      await file.writeAsString(csvContent);
      return file.path;
    }
  } catch (_) {}
  try {
    final tempFile = File('${Directory.systemTemp.path}/$fileName');
    await tempFile.writeAsString(csvContent);
    await Clipboard.setData(ClipboardData(text: csvContent));
    return tempFile.path;
  } catch (_) {
    await Clipboard.setData(ClipboardData(text: csvContent));
    return 'clipboard';
  }
}

Future<bool> printWebDocument({MobileReceiptData? receiptData}) async {
  if (receiptData == null) return false;
  try {
    final prefs = await SharedPreferences.getInstance();
    final printerHost = (prefs.getString('bpos_printer_ip') ?? '').trim();
    if (printerHost.isEmpty) return false;
    final bytes = ThermalPrinterService.buildEscPosReceipt(receiptData);
    return await ThermalPrinterService.printViaWifi(
      host: printerHost,
      bytes: bytes,
    );
  } catch (_) {
    return false;
  }
}
