import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:restaurant_pos/core/services/thermal_printer_service.dart';
import 'package:restaurant_pos/core/services/offline_sync_service.dart';

void main() {
  test('ThermalPrinterService builds ESC/POS receipt with drawer kick and Arabic codepage', () {
    const data = MobileReceiptData(
      storeName: 'SalePay Riyadh',
      invoiceNo: 'INV-1001',
      dateStr: '2026-12-01 16:40',
      items: [
        ReceiptLineItem(name: 'Arabic Coffee', qty: 2, unitPrice: 15.0, lineTotal: 30.0),
      ],
      subtotal: 30.0,
      vatAmount: 4.5,
      netPayable: 34.5,
      paidAmount: 34.5,
      changeAmount: 0.0,
      paymentMethod: 'CARD',
      cardBrand: 'visa',
      cardLast4: '4242',
      currencyCode: 'SAR',
      decimalPlaces: 2,
      rtl: true,
      autoKickDrawer: true,
    );

    final bytes = ThermalPrinterService.buildEscPosReceipt(data);
    // Starts with ESC @ (0x1B, 0x40), Arabic CP864 (0x1B, 0x74, 22), Cash Drawer (0x1B, 0x70, 0x00, 0x19, 0xFA)
    expect(bytes.sublist(0, 2), [0x1B, 0x40]);
    expect(bytes.sublist(2, 5), [0x1B, 0x74, 22]);
    expect(bytes.sublist(5, 10), [0x1B, 0x70, 0x00, 0x19, 0xFA]);
    // Ends with GS V 0 (cut)
    expect(bytes.sublist(bytes.length - 3), [0x1D, 0x56, 0x00]);
  });

  test('OfflineSyncService queues offline sales with unique idempotencyKey and syncs cleanly', () async {
    SharedPreferences.setMockInitialValues({});
    final sync = OfflineSyncService();

    final tx1 = await sync.enqueueOfflineSale(
      branchId: 'br_1',
      salePayload: {'total': 50.0, 'items': []},
    );
    final tx2 = await sync.enqueueOfflineSale(
      branchId: 'br_1',
      salePayload: {'total': 25.0, 'items': []},
    );

    expect(tx1.idempotencyKey, isNot(equals(tx2.idempotencyKey)));
    expect((await sync.getPendingQueue()).length, 2);

    final mockClient = MockClient((req) async {
      expect(req.url.path, '/api/v1/sync/upload');
      final body = jsonDecode(req.body) as Map<String, dynamic>;
      expect((body['transactions'] as List).length, 2);
      return http.Response('{"ok": true}', 200);
    });

    final syncedCount = await sync.syncPending(
      baseUrl: 'https://api.example.com',
      authToken: 'test-token',
      client: mockClient,
    );

    expect(syncedCount, 2);
    expect((await sync.getPendingQueue()).length, 0);
  });
}
