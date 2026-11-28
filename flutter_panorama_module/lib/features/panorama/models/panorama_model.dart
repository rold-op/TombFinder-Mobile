import 'package:hive/hive.dart';

/// Represents a single clickable deceased headstone hotspot mapped onto
/// spherical equirectangular coordinates inside a 360-degree panorama.
class GraveHotspotModel {
  final String graveId;
  final String fullName;
  final String plotCode;
  final double longitudeDeg;
  final double latitudeDeg;

  const GraveHotspotModel({
    required this.graveId,
    required this.fullName,
    required this.plotCode,
    required this.longitudeDeg,
    required this.latitudeDeg,
  });

  GraveHotspotModel copyWith({
    String? graveId,
    String? fullName,
    String? plotCode,
    double? longitudeDeg,
    double? latitudeDeg,
  }) {
    return GraveHotspotModel(
      graveId: graveId ?? this.graveId,
      fullName: fullName ?? this.fullName,
      plotCode: plotCode ?? this.plotCode,
      longitudeDeg: longitudeDeg ?? this.longitudeDeg,
      latitudeDeg: latitudeDeg ?? this.latitudeDeg,
    );
  }

  factory GraveHotspotModel.fromJson(Map<String, dynamic> json) {
    return GraveHotspotModel(
      graveId: (json['grave_id'] ?? json['graveId'] ?? '').toString(),
      fullName: (json['full_name'] ?? json['fullName'] ?? '').toString(),
      plotCode: (json['plot_code'] ?? json['plotCode'] ?? '').toString(),
      longitudeDeg: ((json['longitude_deg'] ?? json['longitudeDeg'] ?? 0) as num).toDouble(),
      latitudeDeg: ((json['latitude_deg'] ?? json['latitudeDeg'] ?? 0) as num).toDouble(),
    );
  }

  Map<String, dynamic> toJson() => {
        'grave_id': graveId,
        'full_name': fullName,
        'plot_code': plotCode,
        'longitude_deg': longitudeDeg,
        'latitude_deg': latitudeDeg,
      };
}

/// Offline-first panorama record stored in Hive (`cemetery_panoramas_box`).
class TombPanoramaModel {
  final String panoramaId;
  final String cemeteryId;
  final String sectionName;
  final String? localPanoramaPath;
  final String? remotePanoramaUrl;
  final double initialAzimuthDeg;
  final List<GraveHotspotModel> hotspots;
  final bool isSynced;
  final DateTime updatedAt;

  const TombPanoramaModel({
    required this.panoramaId,
    required this.cemeteryId,
    required this.sectionName,
    this.localPanoramaPath,
    this.remotePanoramaUrl,
    required this.initialAzimuthDeg,
    required this.hotspots,
    this.isSynced = true,
    required this.updatedAt,
  });

  TombPanoramaModel copyWith({
    String? panoramaId,
    String? cemeteryId,
    String? sectionName,
    String? localPanoramaPath,
    String? remotePanoramaUrl,
    double? initialAzimuthDeg,
    List<GraveHotspotModel>? hotspots,
    bool? isSynced,
    DateTime? updatedAt,
  }) {
    return TombPanoramaModel(
      panoramaId: panoramaId ?? this.panoramaId,
      cemeteryId: cemeteryId ?? this.cemeteryId,
      sectionName: sectionName ?? this.sectionName,
      localPanoramaPath: localPanoramaPath ?? this.localPanoramaPath,
      remotePanoramaUrl: remotePanoramaUrl ?? this.remotePanoramaUrl,
      initialAzimuthDeg: initialAzimuthDeg ?? this.initialAzimuthDeg,
      hotspots: hotspots ?? this.hotspots,
      isSynced: isSynced ?? this.isSynced,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }

  factory TombPanoramaModel.fromJson(Map<String, dynamic> json) {
    final rawHotspots = (json['hotspots'] as List<dynamic>? ?? const []);
    return TombPanoramaModel(
      panoramaId: (json['panorama_id'] ?? json['id'] ?? '').toString(),
      cemeteryId: (json['cemetery_id'] ?? '').toString(),
      sectionName: (json['section_name'] ?? '').toString(),
      localPanoramaPath: json['local_panorama_path']?.toString(),
      remotePanoramaUrl: (json['remote_panorama_url'] ?? json['file_url'] ?? json['file_path'])?.toString(),
      initialAzimuthDeg: ((json['initial_azimuth_deg'] ?? 0) as num).toDouble(),
      hotspots: rawHotspots
          .whereType<Map<String, dynamic>>()
          .map(GraveHotspotModel.fromJson)
          .toList(),
      isSynced: json['is_synced'] as bool? ?? true,
      updatedAt: DateTime.tryParse(json['updated_at']?.toString() ?? '') ?? DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() => {
        'panorama_id': panoramaId,
        'cemetery_id': cemeteryId,
        'section_name': sectionName,
        'local_panorama_path': localPanoramaPath,
        'remote_panorama_url': remotePanoramaUrl,
        'initial_azimuth_deg': initialAzimuthDeg,
        'hotspots': hotspots.map((h) => h.toJson()).toList(),
        'is_synced': isSynced,
        'updated_at': updatedAt.toIso8601String(),
      };
}

/// Offline sync queue item persisted in Hive (`panorama_sync_queue_box`) when
/// Staff Mode pins a headstone without cellular connectivity.
class PanoramaSyncQueueItem {
  final String queueId;
  final String panoramaId;
  final String graveId;
  final String fullName;
  final String plotCode;
  final double longitudeDeg;
  final double latitudeDeg;
  final DateTime createdAt;
  final int retryCount;
  final String? lastError;

  const PanoramaSyncQueueItem({
    required this.queueId,
    required this.panoramaId,
    required this.graveId,
    required this.fullName,
    required this.plotCode,
    required this.longitudeDeg,
    required this.latitudeDeg,
    required this.createdAt,
    this.retryCount = 0,
    this.lastError,
  });

  PanoramaSyncQueueItem copyWith({
    int? retryCount,
    String? lastError,
  }) {
    return PanoramaSyncQueueItem(
      queueId: queueId,
      panoramaId: panoramaId,
      graveId: graveId,
      fullName: fullName,
      plotCode: plotCode,
      longitudeDeg: longitudeDeg,
      latitudeDeg: latitudeDeg,
      createdAt: createdAt,
      retryCount: retryCount ?? this.retryCount,
      lastError: lastError,
    );
  }
}

/// Lightweight grave summary used inside the Staff Mode pin-assignment sheet.
class GraveSummaryItem {
  final String graveId;
  final String fullName;
  final String plotCode;
  final String? birthDeathSpan;
  final double? latitude;
  final double? longitude;

  const GraveSummaryItem({
    required this.graveId,
    required this.fullName,
    required this.plotCode,
    this.birthDeathSpan,
    this.latitude,
    this.longitude,
  });
}

// ---------------------------------------------------------------------------
// Manual Hive TypeAdapters (zero build_runner dependency)
// ---------------------------------------------------------------------------

class GraveHotspotModelAdapter extends TypeAdapter<GraveHotspotModel> {
  @override
  final int typeId = 41;

  @override
  GraveHotspotModel read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return GraveHotspotModel(
      graveId: fields[0] as String,
      fullName: fields[1] as String,
      plotCode: fields[2] as String,
      longitudeDeg: (fields[3] as num).toDouble(),
      latitudeDeg: (fields[4] as num).toDouble(),
    );
  }

  @override
  void write(BinaryWriter writer, GraveHotspotModel obj) {
    writer
      ..writeByte(5)
      ..writeByte(0)
      ..write(obj.graveId)
      ..writeByte(1)
      ..write(obj.fullName)
      ..writeByte(2)
      ..write(obj.plotCode)
      ..writeByte(3)
      ..write(obj.longitudeDeg)
      ..writeByte(4)
      ..write(obj.latitudeDeg);
  }
}

class TombPanoramaModelAdapter extends TypeAdapter<TombPanoramaModel> {
  @override
  final int typeId = 42;

  @override
  TombPanoramaModel read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return TombPanoramaModel(
      panoramaId: fields[0] as String,
      cemeteryId: fields[1] as String,
      sectionName: fields[2] as String,
      localPanoramaPath: fields[3] as String?,
      remotePanoramaUrl: fields[4] as String?,
      initialAzimuthDeg: (fields[5] as num).toDouble(),
      hotspots: (fields[6] as List).cast<GraveHotspotModel>(),
      isSynced: fields[7] as bool? ?? true,
      updatedAt: DateTime.fromMillisecondsSinceEpoch(fields[8] as int),
    );
  }

  @override
  void write(BinaryWriter writer, TombPanoramaModel obj) {
    writer
      ..writeByte(9)
      ..writeByte(0)
      ..write(obj.panoramaId)
      ..writeByte(1)
      ..write(obj.cemeteryId)
      ..writeByte(2)
      ..write(obj.sectionName)
      ..writeByte(3)
      ..write(obj.localPanoramaPath)
      ..writeByte(4)
      ..write(obj.remotePanoramaUrl)
      ..writeByte(5)
      ..write(obj.initialAzimuthDeg)
      ..writeByte(6)
      ..write(obj.hotspots)
      ..writeByte(7)
      ..write(obj.isSynced)
      ..writeByte(8)
      ..write(obj.updatedAt.millisecondsSinceEpoch);
  }
}

class PanoramaSyncQueueItemAdapter extends TypeAdapter<PanoramaSyncQueueItem> {
  @override
  final int typeId = 43;

  @override
  PanoramaSyncQueueItem read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return PanoramaSyncQueueItem(
      queueId: fields[0] as String,
      panoramaId: fields[1] as String,
      graveId: fields[2] as String,
      fullName: fields[3] as String,
      plotCode: fields[4] as String,
      longitudeDeg: (fields[5] as num).toDouble(),
      latitudeDeg: (fields[6] as num).toDouble(),
      createdAt: DateTime.fromMillisecondsSinceEpoch(fields[7] as int),
      retryCount: fields[8] as int? ?? 0,
      lastError: fields[9] as String?,
    );
  }

  @override
  void write(BinaryWriter writer, PanoramaSyncQueueItem obj) {
    writer
      ..writeByte(10)
      ..writeByte(0)
      ..write(obj.queueId)
      ..writeByte(1)
      ..write(obj.panoramaId)
      ..writeByte(2)
      ..write(obj.graveId)
      ..writeByte(3)
      ..write(obj.fullName)
      ..writeByte(4)
      ..write(obj.plotCode)
      ..writeByte(5)
      ..write(obj.longitudeDeg)
      ..writeByte(6)
      ..write(obj.latitudeDeg)
      ..writeByte(7)
      ..write(obj.createdAt.millisecondsSinceEpoch)
      ..writeByte(8)
      ..write(obj.retryCount)
      ..writeByte(9)
      ..write(obj.lastError);
  }
}
