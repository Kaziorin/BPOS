import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class OfflineQueuedTx {
  final String id;
  final String idempotencyKey;
  final String entityType;
  final String branchId;
  final int localSequence;
  final Map<String, dynamic> payload;
  final String createdAtIso;

  const OfflineQueuedTx({
    required this.id,
    required this.idempotencyKey,
    required this.entityType,
    required this.branchId,
    required this.localSequence,
    required this.payload,
    required this.createdAtIso,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'idempotencyKey': idempotencyKey,
        'entityType': entityType,
        'branchId': branchId,
        'localSequence': localSequence,
        'payload': payload,
        'createdAt': createdAtIso,
      };

  factory OfflineQueuedTx.fromJson(Map<String, dynamic> json) => OfflineQueuedTx(
        id: json['id']?.toString() ?? '',
        idempotencyKey: json['idempotencyKey']?.toString() ?? '',
        entityType: json['entityType']?.toString() ?? 'SALE',
        branchId: json['branchId']?.toString() ?? '',
        localSequence: (json['localSequence'] as num?)?.toInt() ?? 0,
        payload: Map<String, dynamic>.from(json['payload'] as Map? ?? const {}),
        createdAtIso: json['createdAt']?.toString() ?? '',
      );
}

class OfflineSyncService {
  static const String _queueKey = 'bpos_offline_tx_queue_v1';
  static const String _seqKey = 'bpos_offline_seq_v1';
  static const String _deviceKey = 'bpos_offline_device_id_v1';
  static const String _catalogKey = 'bpos_offline_catalog_cache_v1';

  Future<String> getOrCreateDeviceId() async {
    final prefs = await SharedPreferences.getInstance();
    var id = prefs.getString(_deviceKey);
    if (id == null || id.isEmpty) {
      id = 'mob_${DateTime.now().microsecondsSinceEpoch}';
      await prefs.setString(_deviceKey, id);
    }
    return id;
  }

  Future<int> _nextSequence(SharedPreferences prefs) async {
    final next = (prefs.getInt(_seqKey) ?? 0) + 1;
    await prefs.setInt(_seqKey, next);
    return next;
  }

  Future<List<OfflineQueuedTx>> getPendingQueue() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_queueKey);
    if (raw == null || raw.isEmpty) return [];
    final decoded = jsonDecode(raw) as List<dynamic>;
    return decoded
        .map((e) => OfflineQueuedTx.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  Future<OfflineQueuedTx> enqueueOfflineSale({
    required String branchId,
    required Map<String, dynamic> salePayload,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final deviceId = await getOrCreateDeviceId();
    final seq = await _nextSequence(prefs);
    final now = DateTime.now().toUtc();
    final idempotencyKey = '$deviceId-$seq-${now.microsecondsSinceEpoch}';

    final tx = OfflineQueuedTx(
      id: 'off_${seq}_${now.millisecondsSinceEpoch}',
      idempotencyKey: idempotencyKey,
      entityType: 'SALE',
      branchId: branchId,
      localSequence: seq,
      payload: salePayload,
      createdAtIso: now.toIso8601String(),
    );

    final current = await getPendingQueue();
    current.add(tx);
    await prefs.setString(_queueKey, jsonEncode(current.map((e) => e.toJson()).toList()));
    return tx;
  }

  Future<void> cacheCatalog(List<Map<String, dynamic>> products) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_catalogKey, jsonEncode(products));
  }

  Future<List<Map<String, dynamic>>> loadCachedCatalog() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_catalogKey);
    if (raw == null || raw.isEmpty) return [];
    final decoded = jsonDecode(raw) as List<dynamic>;
    return decoded.map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  /// Sync pending offline transactions to backend /api/v1/sync/upload idempotently.
  Future<int> syncPending({
    required String baseUrl,
    required String authToken,
    http.Client? client,
  }) async {
    final queue = await getPendingQueue();
    if (queue.isEmpty) return 0;

    final deviceId = await getOrCreateDeviceId();
    final httpClient = client ?? http.Client();
    try {
      final res = await httpClient.post(
        Uri.parse('$baseUrl/api/v1/sync/upload'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $authToken',
        },
        body: jsonEncode({
          'deviceId': deviceId,
          'transactions': queue.map((e) => e.toJson()).toList(),
        }),
      );
      if (res.statusCode >= 200 && res.statusCode < 300) {
        final prefs = await SharedPreferences.getInstance();
        await prefs.remove(_queueKey);
        return queue.length;
      }
      return 0;
    } finally {
      if (client == null) httpClient.close();
    }
  }
}
