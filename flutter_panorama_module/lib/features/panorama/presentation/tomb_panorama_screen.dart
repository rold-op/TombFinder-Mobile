import 'dart:io';

import 'package:flutter/material.dart';
import 'package:panorama_viewer/panorama_viewer.dart';

import '../data/panorama_repository.dart';
import '../models/panorama_model.dart';

/// TombFinder Stone & Sage Design Tokens (60-30-10 Ratio)
class _TombPalette {
  static const Color alabasterCanvas = Color(0xFFF8F9FA);
  static const Color pureWhite = Color(0xFFFFFFFF);
  static const Color hairlineBorder = Color(0xFFE2E8F0);
  static const Color mineralSlateTeal = Color(0xFF335C67);
  static const Color sageGreen = Color(0xFF6B8F71);
  static const Color ink = Color(0xFF111827);
  static const Color slate = Color(0xFF475569);
  static const Color mutedErrorWash = Color(0xFFFEE2E2);
  static const Color mutedErrorText = Color(0xFF991B1B);
}

class TombPanoramaScreen extends StatefulWidget {
  final TombPanoramaModel initialPanorama;
  final PanoramaRepository repository;
  final List<GraveSummaryItem> sectionGraves;
  final bool isStaffMode;
  final bool isOfflineQueueLocked;
  final void Function(GraveHotspotModel hotspot)? onOpenWalkingNavigation;

  const TombPanoramaScreen({
    super.key,
    required this.initialPanorama,
    required this.repository,
    required this.sectionGraves,
    this.isStaffMode = false,
    this.isOfflineQueueLocked = false,
    this.onOpenWalkingNavigation,
  });

  @override
  State<TombPanoramaScreen> createState() => _TombPanoramaScreenState();
}

class _TombPanoramaScreenState extends State<TombPanoramaScreen> {
  late TombPanoramaModel _panorama;
  late double _currentLongitudeDeg;
  late double _currentLatitudeDeg;
  SensorControl _sensorControl = SensorControl.none;
  String? _selectedGraveId;
  String? _cacheOrSyncError;
  bool _isCachingImage = false;

  @override
  void initState() {
    super.initState();
    _panorama = widget.initialPanorama;
    _currentLongitudeDeg = _azimuthToLongitude(_panorama.initialAzimuthDeg);
    _currentLatitudeDeg = -5.0;
    _ensureLocalPanoramaReady();
  }

  /// Converts compass azimuth (0..360) to PanoramaViewer longitude (-180..180).
  double _azimuthToLongitude(double azimuth) {
    final mod = azimuth % 360;
    return mod > 180 ? mod - 360 : mod;
  }

  /// Converts PanoramaViewer longitude (-180..180) back to compass azimuth (0..360).
  double _longitudeToAzimuth(double longitude) {
    return (longitude + 360) % 360;
  }

  Future<void> _ensureLocalPanoramaReady() async {
    final localPath = _panorama.localPanoramaPath;
    if (localPath != null && await File(localPath).exists()) {
      final valid = await widget.repository.isLocalPanoramaValid(localPath);
      if (!valid && mounted) {
        setState(() {
          _cacheOrSyncError =
              'Cached panorama exceeds 4096x2048 OpenGL limit or is corrupted.';
        });
      }
      return;
    }

    if (_panorama.remotePanoramaUrl == null) {
      if (mounted) {
        setState(() {
          _cacheOrSyncError = 'Offline panorama file missing from local storage.';
        });
      }
      return;
    }

    setState(() => _isCachingImage = true);
    try {
      final updated = await widget.repository.cachePanoramaImageToDisk(_panorama);
      if (mounted) {
        setState(() {
          _panorama = updated;
          _cacheOrSyncError = null;
          _isCachingImage = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _cacheOrSyncError = 'Offline cache unavailable: $e';
          _isCachingImage = false;
        });
      }
    }
  }

  Image _buildPanoramaImage() {
    final localPath = _panorama.localPanoramaPath;
    if (localPath != null && File(localPath).existsSync()) {
      return Image.file(
        File(localPath),
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => const SizedBox.shrink(),
      );
    }
    return Image.network(
      _panorama.remotePanoramaUrl ?? '',
      fit: BoxFit.cover,
      errorBuilder: (_, __, ___) => const SizedBox.shrink(),
    );
  }

  void _toggleSensorControl() {
    setState(() {
      _sensorControl = _sensorControl == SensorControl.none
          ? SensorControl.orientation
          : SensorControl.none;
    });
  }

  void _onHotspotTapped(GraveHotspotModel hotspot) {
    setState(() => _selectedGraveId = hotspot.graveId);
    _showGraveProfileSheet(hotspot);
  }

  void _showGraveProfileSheet(GraveHotspotModel hotspot) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: _TombPalette.alabasterCanvas,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
        side: BorderSide(color: _TombPalette.hairlineBorder, width: 1),
      ),
      builder: (sheetCtx) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: _TombPalette.pureWhite,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: _TombPalette.hairlineBorder,
                      width: 1,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        hotspot.fullName,
                        style: const TextStyle(
                          fontFamily: 'Geist',
                          fontSize: 18,
                          fontWeight: FontWeight.w600,
                          color: _TombPalette.ink,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: _TombPalette.alabasterCanvas,
                              borderRadius: BorderRadius.circular(6),
                              border: Border.all(
                                color: _TombPalette.hairlineBorder,
                                width: 1,
                              ),
                            ),
                            child: Text(
                              hotspot.plotCode,
                              style: const TextStyle(
                                fontFamily: 'GeistMono',
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                                fontFeatures: [FontFeature.tabularFigures()],
                                color: _TombPalette.ink,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            _panorama.sectionName,
                            style: const TextStyle(
                              fontFamily: 'Geist',
                              fontSize: 13,
                              color: _TombPalette.slate,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text(
                        'AZIMUTH ${_longitudeToAzimuth(hotspot.longitudeDeg).toStringAsFixed(1)}°  ·  PITCH ${hotspot.latitudeDeg.toStringAsFixed(1)}°',
                        style: const TextStyle(
                          fontFamily: 'GeistMono',
                          fontSize: 11,
                          fontFeatures: [FontFeature.tabularFigures()],
                          color: _TombPalette.slate,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                // Six-Rule Button Spec: single primary #335C67 button per sheet
                _SixRulePrimaryButton(
                  label: 'Walking Navigation',
                  icon: Icons.directions_walk_outlined,
                  isLoading: false,
                  isDisabled: false,
                  onPressed: () {
                    Navigator.of(sheetCtx).pop();
                    widget.onOpenWalkingNavigation?.call(hotspot);
                  },
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  void _openStaffPinSheet(double longitudeDeg, double latitudeDeg) {
    String searchQuery = '';
    GraveSummaryItem? selectedGrave;
    bool isSaving = false;
    String? saveError;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: _TombPalette.alabasterCanvas,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
        side: BorderSide(color: _TombPalette.hairlineBorder, width: 1),
      ),
      builder: (sheetCtx) {
        return StatefulBuilder(
          builder: (ctx, setSheetState) {
            final filtered = widget.sectionGraves.where((g) {
              if (searchQuery.trim().isEmpty) return true;
              final q = searchQuery.toLowerCase();
              return g.fullName.toLowerCase().contains(q) ||
                  g.plotCode.toLowerCase().contains(q);
            }).toList();

            return SafeArea(
              child: Padding(
                padding: EdgeInsets.fromLTRB(
                  20,
                  16,
                  20,
                  MediaQuery.of(ctx).viewInsets.bottom + 20,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Assign Headstone Pin',
                          style: TextStyle(
                            fontFamily: 'Geist',
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                            color: _TombPalette.ink,
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: _TombPalette.pureWhite,
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(
                              color: _TombPalette.hairlineBorder,
                              width: 1,
                            ),
                          ),
                          child: Text(
                            'LON ${longitudeDeg.toStringAsFixed(1)}°  LAT ${latitudeDeg.toStringAsFixed(1)}°',
                            style: const TextStyle(
                              fontFamily: 'GeistMono',
                              fontSize: 11,
                              fontFeatures: [FontFeature.tabularFigures()],
                              color: _TombPalette.slate,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      style: const TextStyle(
                        fontFamily: 'Geist',
                        fontSize: 14,
                        color: _TombPalette.ink,
                      ),
                      decoration: InputDecoration(
                        hintText: 'Search deceased name or plot code',
                        hintStyle: const TextStyle(
                          fontFamily: 'Geist',
                          color: _TombPalette.slate,
                        ),
                        prefixIcon: const Icon(
                          Icons.search,
                          size: 18,
                          color: _TombPalette.slate,
                        ),
                        filled: true,
                        fillColor: _TombPalette.pureWhite,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 12,
                        ),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                          borderSide: const BorderSide(
                            color: _TombPalette.hairlineBorder,
                            width: 1,
                          ),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                          borderSide: const BorderSide(
                            color: _TombPalette.mineralSlateTeal,
                            width: 1.5,
                          ),
                        ),
                      ),
                      onChanged: (value) {
                        setSheetState(() => searchQuery = value);
                      },
                    ),
                    const SizedBox(height: 12),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxHeight: 220),
                      child: Container(
                        decoration: BoxDecoration(
                          color: _TombPalette.pureWhite,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(
                            color: _TombPalette.hairlineBorder,
                            width: 1,
                          ),
                        ),
                        child: ListView.separated(
                          shrinkWrap: true,
                          itemCount: filtered.length,
                          separatorBuilder: (_, __) => const Divider(
                            height: 1,
                            color: _TombPalette.hairlineBorder,
                          ),
                          itemBuilder: (_, idx) {
                            final grave = filtered[idx];
                            final isSelected =
                                selectedGrave?.graveId == grave.graveId;
                            return InkWell(
                              onTap: () {
                                setSheetState(() => selectedGrave = grave);
                              },
                              child: Container(
                                constraints: const BoxConstraints(minHeight: 48),
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 14,
                                  vertical: 10,
                                ),
                                color: isSelected
                                    ? _TombPalette.alabasterCanvas
                                    : _TombPalette.pureWhite,
                                child: Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        grave.fullName,
                                        style: TextStyle(
                                          fontFamily: 'Geist',
                                          fontSize: 14,
                                          fontWeight: isSelected
                                              ? FontWeight.w600
                                              : FontWeight.w500,
                                          color: _TombPalette.ink,
                                        ),
                                      ),
                                    ),
                                    Text(
                                      grave.plotCode,
                                      style: const TextStyle(
                                        fontFamily: 'GeistMono',
                                        fontSize: 12,
                                        fontFeatures: [
                                          FontFeature.tabularFigures()
                                        ],
                                        color: _TombPalette.slate,
                                      ),
                                    ),
                                    if (isSelected) ...[
                                      const SizedBox(width: 8),
                                      const Icon(
                                        Icons.check,
                                        size: 16,
                                        color: _TombPalette.mineralSlateTeal,
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                      ),
                    ),
                    if (saveError != null) ...[
                      const SizedBox(height: 10),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: _TombPalette.mutedErrorWash,
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(
                            color: _TombPalette.hairlineBorder,
                            width: 1,
                          ),
                        ),
                        child: Text(
                          saveError!,
                          style: const TextStyle(
                            fontFamily: 'Geist',
                            fontSize: 12,
                            color: _TombPalette.mutedErrorText,
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 16),
                    _SixRulePrimaryButton(
                      label: 'Save Pin',
                      icon: Icons.push_pin_outlined,
                      isLoading: isSaving,
                      isDisabled: widget.isOfflineQueueLocked ||
                          selectedGrave == null,
                      onPressed: () async {
                        if (selectedGrave == null) return;
                        setSheetState(() {
                          isSaving = true;
                          saveError = null;
                        });
                        try {
                          final updated = await widget.repository
                              .upsertHotspotOfflineFirst(
                            panorama: _panorama,
                            hotspot: GraveHotspotModel(
                              graveId: selectedGrave!.graveId,
                              fullName: selectedGrave!.fullName,
                              plotCode: selectedGrave!.plotCode,
                              longitudeDeg: longitudeDeg,
                              latitudeDeg: latitudeDeg,
                            ),
                          );
                          if (mounted) {
                            setState(() {
                              _panorama = updated;
                              _selectedGraveId = selectedGrave!.graveId;
                            });
                          }
                          if (ctx.mounted) Navigator.of(ctx).pop();
                        } catch (e) {
                          setSheetState(() {
                            isSaving = false;
                            saveError = 'Offline save failed: $e';
                          });
                        }
                      },
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final initialLongitude = _azimuthToLongitude(_panorama.initialAzimuthDeg);
    final isOfflineReady = _panorama.localPanoramaPath != null &&
        File(_panorama.localPanoramaPath!).existsSync();
    final statusLabel = !_panorama.isSynced
        ? 'QUEUED'
        : (isOfflineReady ? 'OFFLINE READY' : 'SYNCED');

    return Scaffold(
      backgroundColor: _TombPalette.ink,
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(60),
        child: Container(
          decoration: const BoxDecoration(
            color: _TombPalette.alabasterCanvas,
            border: Border(
              bottom: BorderSide(
                color: _TombPalette.hairlineBorder,
                width: 1,
              ),
            ),
          ),
          child: SafeArea(
            bottom: false,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              child: Row(
                children: [
                  _AccessibleHeaderIconButton(
                    icon: Icons.arrow_back,
                    tooltip: 'Back',
                    onPressed: () => Navigator.of(context).maybePop(),
                  ),
                  Expanded(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _panorama.sectionName,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontFamily: 'Geist',
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: _TombPalette.ink,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 6,
                                vertical: 2,
                              ),
                              decoration: BoxDecoration(
                                color: _TombPalette.sageGreen.withOpacity(0.14),
                                borderRadius: BorderRadius.circular(4),
                                border: Border.all(
                                  color: _TombPalette.sageGreen,
                                  width: 1,
                                ),
                              ),
                              child: Text(
                                statusLabel,
                                style: const TextStyle(
                                  fontFamily: 'Geist',
                                  fontSize: 10,
                                  fontWeight: FontWeight.w600,
                                  color: _TombPalette.sageGreen,
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              'HDG ${_longitudeToAzimuth(_currentLongitudeDeg).toStringAsFixed(1)}°',
                              style: const TextStyle(
                                fontFamily: 'GeistMono',
                                fontSize: 11,
                                fontWeight: FontWeight.w500,
                                fontFeatures: [FontFeature.tabularFigures()],
                                color: _TombPalette.slate,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  _AccessibleHeaderIconButton(
                    icon: _sensorControl == SensorControl.orientation
                        ? Icons.screen_rotation_alt
                        : Icons.touch_app_outlined,
                    tooltip: _sensorControl == SensorControl.orientation
                        ? 'Switch to Touch Drag'
                        : 'Switch to Gyroscope Tilt',
                    isActive: _sensorControl == SensorControl.orientation,
                    onPressed: _toggleSensorControl,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      body: Stack(
        children: [
          PanoramaViewer(
            longitude: initialLongitude,
            latitude: -5.0,
            sensorControl: _sensorControl,
            onViewChanged: (longitude, latitude, tilt) {
              setState(() {
                _currentLongitudeDeg = longitude;
                _currentLatitudeDeg = latitude;
              });
            },
            onTap: widget.isStaffMode
                ? (longitude, latitude, tilt) {
                    _openStaffPinSheet(longitude, latitude);
                  }
                : null,
            hotspots: _panorama.hotspots.map((hotspot) {
              final isSelected = _selectedGraveId == hotspot.graveId;
              return Hotspot(
                latitude: hotspot.latitudeDeg,
                longitude: hotspot.longitudeDeg,
                width: 168,
                height: 58,
                widget: _HotspotTagCard(
                  hotspot: hotspot,
                  isSelected: isSelected,
                  onTap: () => _onHotspotTapped(hotspot),
                ),
              );
            }).toList(),
            child: _buildPanoramaImage(),
          ),
          if (_isCachingImage)
            Positioned(
              top: 12,
              left: 16,
              right: 16,
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 10,
                ),
                decoration: BoxDecoration(
                  color: _TombPalette.pureWhite,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: _TombPalette.hairlineBorder,
                    width: 1,
                  ),
                ),
                child: const Row(
                  children: [
                    SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: _TombPalette.mineralSlateTeal,
                      ),
                    ),
                    SizedBox(width: 10),
                    Text(
                      'Caching 360° panorama for offline use...',
                      style: TextStyle(
                        fontFamily: 'Geist',
                        fontSize: 12,
                        color: _TombPalette.ink,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          if (_cacheOrSyncError != null)
            Positioned(
              bottom: 16,
              left: 16,
              right: 16,
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: _TombPalette.mutedErrorWash,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: _TombPalette.hairlineBorder,
                    width: 1,
                  ),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.error_outline,
                      size: 18,
                      color: _TombPalette.mutedErrorText,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _cacheOrSyncError!,
                        style: const TextStyle(
                          fontFamily: 'Geist',
                          fontSize: 12,
                          color: _TombPalette.mutedErrorText,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _HotspotTagCard extends StatelessWidget {
  final GraveHotspotModel hotspot;
  final bool isSelected;
  final VoidCallback onTap;

  const _HotspotTagCard({
    required this.hotspot,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: '${hotspot.fullName}, plot ${hotspot.plotCode}',
      child: Material(
        color: isSelected
            ? _TombPalette.mineralSlateTeal
            : _TombPalette.pureWhite,
        borderRadius: BorderRadius.circular(10),
        child: InkWell(
          borderRadius: BorderRadius.circular(10),
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: 48, minWidth: 48),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(10),
              border: Border.all(
                color: isSelected
                    ? _TombPalette.mineralSlateTeal
                    : _TombPalette.hairlineBorder,
                width: 1,
              ),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  hotspot.fullName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: 'Geist',
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: isSelected
                        ? _TombPalette.pureWhite
                        : _TombPalette.ink,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  hotspot.plotCode,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: 'GeistMono',
                    fontSize: 10,
                    fontFeatures: const [FontFeature.tabularFigures()],
                    color: isSelected
                        ? _TombPalette.pureWhite.withOpacity(0.9)
                        : _TombPalette.slate,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _AccessibleHeaderIconButton extends StatelessWidget {
  final IconData icon;
  final String tooltip;
  final bool isActive;
  final VoidCallback onPressed;

  const _AccessibleHeaderIconButton({
    required this.icon,
    required this.tooltip,
    this.isActive = false,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(4),
      child: Semantics(
        button: true,
        label: tooltip,
        child: IconButton(
          onPressed: onPressed,
          tooltip: tooltip,
          constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
          padding: const EdgeInsets.all(12),
          style: IconButton.styleFrom(
            backgroundColor: isActive
                ? _TombPalette.mineralSlateTeal
                : _TombPalette.pureWhite,
            foregroundColor: isActive
                ? _TombPalette.pureWhite
                : _TombPalette.ink,
            side: const BorderSide(
              color: _TombPalette.hairlineBorder,
              width: 1,
            ),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
          icon: Icon(icon, size: 18),
        ),
      ),
    );
  }
}

class _SixRulePrimaryButton extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool isLoading;
  final bool isDisabled;
  final VoidCallback onPressed;

  const _SixRulePrimaryButton({
    required this.label,
    required this.icon,
    required this.isLoading,
    required this.isDisabled,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    final effectiveDisabled = isDisabled || isLoading;
    return Opacity(
      opacity: isDisabled ? 0.5 : 1.0,
      child: SizedBox(
        width: double.infinity,
        child: ElevatedButton(
          onPressed: effectiveDisabled ? null : onPressed,
          style: ElevatedButton.styleFrom(
            minimumSize: const Size.fromHeight(48),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            elevation: 0,
            backgroundColor: _TombPalette.mineralSlateTeal,
            foregroundColor: _TombPalette.pureWhite,
            disabledBackgroundColor: _TombPalette.mineralSlateTeal,
            disabledForegroundColor: _TombPalette.pureWhite,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              SizedBox(
                width: 16,
                height: 16,
                child: isLoading
                    ? const CircularProgressIndicator(
                        strokeWidth: 2,
                        color: _TombPalette.pureWhite,
                      )
                    : Icon(icon, size: 16, color: _TombPalette.pureWhite),
              ),
              const SizedBox(width: 8),
              Text(
                label,
                style: const TextStyle(
                  fontFamily: 'Geist',
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
