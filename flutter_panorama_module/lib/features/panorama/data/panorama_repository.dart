import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:hive_flutter/hive_flutter.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

import '../models/panorama_model.dart';

/// Offline-first repository for 360-degree cemetery panoramas and Staff Mode
/// hotspot pinning queues.
class PanoramaRepository {
  static const String panoramasBoxName = 'cemetery_panoramas_box';
  static const String syncQueueBoxName = 'panorama_sync_queue_box';

  /// Android OpenGL texture guardrail: never exceed 4096 x 2048 px.
  static const int maxPanoramaWidthPx = 4096;
  static const int maxPanoramaHeightPx = 2048;

  final String apiBaseUrl;
  final http.Client _httpClient;

  PanoramaRepository({
    required this.apiBaseUrl,
    http.Client? httpClient,
  }) : _httpClient = httpClient ?? http.Client();

  /// Registers Hive adapters and opens required offline boxes.
  static Future<void> initializeHive() async {
    await Hive.initFlutter();
    if (!Hive.isAdapterRegistered(41)) {
      Hive.registerAdapter(GraveHotspotModelAdapter());
    }
    if (!Hive.isAdapterRegistered(42)) {
      Hive.registerAdapter(TombPanoramaModelAdapter());
    }
    if (!Hive.isAdapterRegistered(43)) {
      Hive.registerAdapter(PanoramaSyncQueueItemAdapter());
    }
    if (!Hive.isBoxOpen(panoramasBoxName)) {
      await Hive.openBox<TombPanoramaModel>(panoramasBoxName);
    }
    if (!Hive.isBoxOpen(syncQueueBoxName)) {
      await Hive.openBox<PanoramaSyncQueueItem>(syncQueueBoxName);
    }
  }

  Box<TombPanoramaModel> get _panoramasBox =>
      Hive.box<TombPanoramaModel>(panoramasBoxName);

  Box<PanoramaSyncQueueItem> get _syncQueueBox =>
      Hive.box<PanoramaSyncQueueItem>(syncQueueBoxName);

  bool get hasPendingSyncs => _syncQueueBox.isNotEmpty;

  int get pendingSyncCount => _syncQueueBox.length;

  /// Returns a locally cached panorama if present.
  TombPanoramaModel? getCachedPanorama(String panoramaId) {
    return _panoramasBox.get(panoramaId);
  }

  /// Checks whether [localPanoramaPath] exists on disk and stays within the
  /// 4096 x 2048 Android OpenGL texture limit.
  Future<bool> isLocalPanoramaValid(String? localPath) async {
    if (localPath == null || localPath.isEmpty) return false;
    final file = File(localPath);
    if (!await file.exists()) return false;

    try {
      final bytes = await file.readAsBytes();
      final codec = await ui.instantiateImageCodec(bytes);
      final frame = await codec.getNextFrame();
      final img = frame.image;
      final isWithinLimit =
          img.width <= maxPanoramaWidthPx && img.height <= maxPanoramaHeightPx;
      img.dispose();
      codec.dispose();
      return isWithinLimit;
    } catch (_) {
      return false;
    }
  }

  /// Downloads [remoteUrl] into `<appDocs>/panoramas/<panoramaId>.webp`
  /// and persists the updated [localPanoramaPath] in Hive for offline viewing.
  Future<TombPanoramaModel> cachePanoramaImageToDisk(
    TombPanoramaModel panorama,
  ) async {
    final existingPath = panorama.localPanoramaPath;
    if (existingPath != null && await File(existingPath).exists()) {
      return panorama;
    }

    final remoteUrl = panorama.remotePanoramaUrl;
    if (remoteUrl == null || remoteUrl.isEmpty) {
      throw StateError('No local file or remote panorama URL available.');
    }

    final docsDir = await getApplicationDocumentsDirectory();
    final panoDir = Directory('${docsDir.path}/panoramas');
    if (!await panoDir.exists()) {
      await panoDir.create(recursive: true);
    }

    final resolvedUrl = remoteUrl.startsWith('http')
        ? remoteUrl
        : '$apiBaseUrl${remoteUrl.startsWith('/') ? '' : '/'}$remoteUrl';

    final response = await _httpClient
        .get(Uri.parse(resolvedUrl))
        .timeout(const Duration(seconds: 15));

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw HttpException(
        'Failed to download panorama (${response.statusCode})',
      );
    }

    final targetFile = File('${panoDir.path}/${panorama.panoramaId}.webp');
    await targetFile.writeAsBytes(response.bodyBytes, flush: true);

    final updated = panorama.copyWith(
      localPanoramaPath: targetFile.path,
      updatedAt: DateTime.now(),
    );
    await _panoramasBox.put(updated.panoramaId, updated);
    return updated;
  }

  /// Fetches nearest panorama from FastAPI by GPS, caches metadata in Hive,
  /// and caches the equirectangular image to local disk when online.
  Future<TombPanoramaModel?> fetchNearestPanorama({
    required double latitude,
    required double longitude,
  }) async {
    final uri = Uri.parse(
      '$apiBaseUrl/api/v1/mobile/panoramas/nearest?lat=$latitude&lon=$longitude',
    );
    final response = await _httpClient.get(uri).timeout(const Duration(seconds: 8));
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw HttpException('Nearest panorama lookup failed (${response.statusCode})');
    }

    final decoded = jsonDecode(response.body);
    if (decoded == null || decoded is! Map<String, dynamic>) {
      return null;
    }

    var model = TombPanoramaModel.fromJson(decoded);
    await _panoramasBox.put(model.panoramaId, model);

    if (model.remotePanoramaUrl != null) {
      model = await cachePanoramaImageToDisk(model);
    }
    return model;
  }

  /// Staff Mode offline-first hotspot upsert:
  /// 1. Immediately updates `cemetery_panoramas_box` so the pin appears at once.
  /// 2. Enqueues a `PanoramaSyncQueueItem` in `panorama_sync_queue_box`.
  /// 3. Attempts background sync to FastAPI if reachable.
  Future<TombPanoramaModel> upsertHotspotOfflineFirst({
    required TombPanoramaModel panorama,
    required GraveHotspotModel hotspot,
  }) async {
    final updatedHotspots = List<GraveHotspotModel>.from(panorama.hotspots);
    final existingIdx =
        updatedHotspots.indexWhere((h) => h.graveId == hotspot.graveId);

    if (existingIdx >= 0) {
      updatedHotspots[existingIdx] = hotspot;
    } else {
      updatedHotspots.add(hotspot);
    }

    final updatedPanorama = panorama.copyWith(
      hotspots: updatedHotspots,
      isSynced: false,
      updatedAt: DateTime.now(),
    );
    await _panoramasBox.put(updatedPanorama.panoramaId, updatedPanorama);

    final queueId = '${updatedPanorama.panoramaId}_${hotspot.graveId}';
    await _syncQueueBox.put(
      queueId,
      PanoramaSyncQueueItem(
        queueId: queueId,
        panoramaId: updatedPanorama.panoramaId,
        graveId: hotspot.graveId,
        fullName: hotspot.fullName,
        plotCode: hotspot.plotCode,
        longitudeDeg: hotspot.longitudeDeg,
        latitudeDeg: hotspot.latitudeDeg,
        createdAt: DateTime.now(),
      ),
    );

    // Best-effort immediate background sync; keeps item in queue if offline.
    await flushSyncQueue();
    return _panoramasBox.get(updatedPanorama.panoramaId) ?? updatedPanorama;
  }

  /// Flushes all pending Staff Mode hotspot pins to FastAPI.
  /// Returns the number of items successfully synced.
  Future<int> flushSyncQueue() async {
    if (_syncQueueBox.isEmpty) return 0;

    int syncedCount = 0;
    final keys = _syncQueueBox.keys.toList();

    for (final key in keys) {
      final item = _syncQueueBox.get(key);
      if (item == null) continue;

      try {
        final uri = Uri.parse(
          '$apiBaseUrl/api/v1/mobile/panoramas/${item.panoramaId}/hotspots',
        );
        final response = await _httpClient
            .post(
              uri,
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode({
                'grave_id': item.graveId,
                'longitude_deg': item.longitudeDeg,
                'latitude_deg': item.latitudeDeg,
              }),
            )
            .timeout(const Duration(seconds: 8));

        if (response.statusCode >= 200 && response.statusCode < 300) {
          await _syncQueueBox.delete(key);
          syncedCount++;
        } else {
          await _syncQueueBox.put(
            key,
            item.copyWith(
              retryCount: item.retryCount + 1,
              lastError: 'HTTP ${response.statusCode}',
            ),
          );
        }
      } catch (e) {
        await _syncQueueBox.put(
          key,
          item.copyWith(
            retryCount: item.retryCount + 1,
            lastError: e.toString(),
          ),
        );
      }
    }

    // Mark cached panoramas as synced if no pending items remain for them.
    final pendingPanoramaIds =
        _syncQueueBox.values.map((e) => e.panoramaId).toSet();
    for (final pano in _panoramasBox.values.toList()) {
      final shouldBeSynced = !pendingPanoramaIds.contains(pano.panoramaId);
      if (pano.isSynced != shouldBeSynced) {
        await _panoramasBox.put(
          pano.panoramaId,
          pano.copyWith(isSynced: shouldBeSynced),
        );
      }
    }

    return syncedCount;
  }
}
