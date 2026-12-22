import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  CameraType,
  CameraView,
  FlashMode,
  useCameraPermissions,
} from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import {
  Camera,
  Image as ImageIcon,
  Keyboard,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Zap,
  ZapOff,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScanningOverlay } from '../components/ScanningOverlay';
import { SUBJECT_OPTIONS } from '../constants/models';
import { COLORS, RADII, SPACING } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { solvePhotoProblem } from '../solver/solveService';
import { SolverError, SubjectFilter } from '../types/solver';
import { formatProviderLabel } from '../utils/formatters';
import { preparePhotoForSolving, ProcessedPhoto } from '../utils/imageProcessor';

interface CameraScreenProps {
  isActive: boolean;
  onOpenManual: (opts?: { photoUri?: string; notice?: string }) => void;
  onOpenSettings: () => void;
}

const SUBJECT_QUICK_FILTERS: Array<{ value: SubjectFilter; label: string }> =
  SUBJECT_OPTIONS.slice(0, 4); // Auto, Math, Physics, Chemistry

export function CameraScreen({
  isActive,
  onOpenManual,
  onOpenSettings,
}: CameraScreenProps) {
  const insets = useSafeAreaInsets();
  const { settings, apiKeys, hasActiveVisionKey, addResult } = useAppContext();

  const cameraRef = useRef<CameraView>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [subjectHint, setSubjectHint] = useState<SubjectFilter>(settings.defaultSubject);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSolving, setIsSolving] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<ProcessedPhoto | null>(null);
  const [solvingPhotoUri, setSolvingPhotoUri] = useState<string | null>(null);

  useEffect(() => {
    setSubjectHint(settings.defaultSubject);
  }, [settings.defaultSubject]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const cycleFlash = () => {
    setFlash((prev) => (prev === 'off' ? 'on' : prev === 'on' ? 'auto' : 'off'));
  };

  const toggleFacing = () => {
    setFacing((prev) => (prev === 'back' ? 'front' : 'back'));
  };

  const triggerHaptic = async (style = Haptics.ImpactFeedbackStyle.Medium) => {
    if (Platform.OS === 'web') return;
    try {
      await Haptics.impactAsync(style);
    } catch {
      // Haptics unavailable on some devices/simulators
    }
  };

  const runAutoSolve = async (prepared: ProcessedPhoto) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSolvingPhotoUri(prepared.persistedUri);
    setPendingPhoto(null);
    setIsSolving(true);

    try {
      const result = await solvePhotoProblem({
        image: {
          base64: prepared.base64,
          mimeType: prepared.mimeType,
          uri: prepared.persistedUri,
        },
        settings,
        apiKeys,
        subjectHint,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {}
        );
      }
      addResult(result);
    } catch (err) {
      if (controller.signal.aborted) return;

      if (err instanceof SolverError) {
        if (err.code === 'NO_API_KEY' || err.code === 'NETWORK_ERROR') {
          onOpenManual({
            photoUri: prepared.persistedUri,
            notice: err.message,
          });
          return;
        }
        Alert.alert(
          err.code === 'UNREADABLE_PROBLEM' ? 'Could not read problem' : 'Solve failed',
          err.message,
          [
            { text: 'Retake', style: 'cancel' },
            {
              text: 'Type Manually',
              onPress: () => onOpenManual({ photoUri: prepared.persistedUri }),
            },
          ]
        );
      } else {
        Alert.alert(
          'Unexpected Error',
          err instanceof Error ? err.message : 'Something went wrong while solving.'
        );
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsSolving(false);
      setSolvingPhotoUri(null);
    }
  };

  const handlePhotoAcquired = async (rawUri: string) => {
    try {
      const prepared = await preparePhotoForSolving(rawUri, settings.saveThumbnails);

      // If no Vision AI key is active (or offline mode), open the photo-assisted offline solver
      if (!hasActiveVisionKey || settings.provider === 'offline') {
        const notice =
          settings.provider === 'offline'
            ? 'Offline mode is active — type the problem shown below to solve without internet, or enable Gemini / OpenAI in Settings for automatic photo reading.'
            : `No ${formatProviderLabel(settings.provider)} API key saved yet — type the problem below to solve offline, or add a key in Settings to auto-solve photos.`;
        onOpenManual({
          photoUri: prepared.persistedUri,
          notice,
        });
        return;
      }

      if (settings.autoSolveOnCapture) {
        await runAutoSolve(prepared);
      } else {
        setPendingPhoto(prepared);
      }
    } catch (err) {
      Alert.alert(
        'Image Error',
        err instanceof Error ? err.message : 'Could not prepare this photo.'
      );
    }
  };

  const handleTakePhoto = async () => {
    if (isCapturing || isSolving || !cameraRef.current) return;
    await triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
    setIsCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.9,
        base64: false,
        exif: false,
      });
      if (photo?.uri) {
        await handlePhotoAcquired(photo.uri);
      }
    } catch (err) {
      Alert.alert(
        'Camera Error',
        err instanceof Error ? err.message : 'Could not capture photo.'
      );
    } finally {
      setIsCapturing(false);
    }
  };

  const handlePickFromGallery = async () => {
    if (isCapturing || isSolving) return;
    await triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
        allowsEditing: false,
      });
      if (!picked.canceled && picked.assets[0]?.uri) {
        await handlePhotoAcquired(picked.assets[0].uri);
      }
    } catch (err) {
      Alert.alert(
        'Gallery Error',
        err instanceof Error ? err.message : 'Could not open photo library.'
      );
    }
  };

  const handleCancelSolve = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsSolving(false);
    setSolvingPhotoUri(null);
  };

  const activeEngineBadge = hasActiveVisionKey
    ? formatProviderLabel(settings.provider)
    : 'Offline Math';

  const renderPermissionFallback = () => (
    <View style={styles.permissionCard}>
      <View style={styles.permissionIcon}>
        <Camera size={34} color={COLORS.accent} />
      </View>
      <Text style={styles.permissionTitle}>Snap any problem to solve it</Text>
      <Text style={styles.permissionText}>
        {cameraError
          ? `Camera preview is unavailable (${cameraError}). You can still upload a photo or type a math problem directly.`
          : 'Allow camera access to point at math, physics, or chemistry problems and get instant step-by-step solutions.'}
      </Text>

      {!cameraError && permission?.canAskAgain !== false ? (
        <Pressable
          onPress={() => void requestPermission()}
          style={({ pressed }) => [
            styles.permissionPrimaryBtn,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Camera size={18} color={COLORS.white} />
          <Text style={styles.permissionPrimaryText}>Enable Camera</Text>
        </Pressable>
      ) : null}

      <View style={styles.permissionAltRow}>
        <Pressable
          onPress={() => void handlePickFromGallery()}
          style={styles.permissionAltBtn}
        >
          <ImageIcon size={18} color={COLORS.accent} />
          <Text style={styles.permissionAltText}>Pick Photo</Text>
        </Pressable>
        <Pressable
          onPress={() => onOpenManual()}
          style={styles.permissionAltBtn}
        >
          <Keyboard size={18} color={COLORS.accent} />
          <Text style={styles.permissionAltText}>Type Math</Text>
        </Pressable>
      </View>
    </View>
  );

  const showLiveCamera =
    isActive && permission?.granted && !cameraError && !pendingPhoto && !isSolving;

  return (
    <View style={styles.root}>
      {/* Camera Feed or Preview or Permission State */}
      {pendingPhoto ? (
        <View style={styles.fullFill}>
          <Image
            source={{ uri: pendingPhoto.persistedUri }}
            style={styles.fullFill}
            resizeMode="contain"
          />
          <View
            style={[
              styles.confirmBar,
              { paddingBottom: Math.max(insets.bottom, SPACING.lg) },
            ]}
          >
            <Pressable
              onPress={() => setPendingPhoto(null)}
              style={styles.retakeBtn}
            >
              <RotateCcw size={18} color={COLORS.text} />
              <Text style={styles.retakeText}>Retake</Text>
            </Pressable>
            <Pressable
              onPress={() => void runAutoSolve(pendingPhoto)}
              style={styles.solveNowBtn}
            >
              <Sparkles size={18} color={COLORS.white} />
              <Text style={styles.solveNowText}>Solve Problem</Text>
            </Pressable>
          </View>
        </View>
      ) : showLiveCamera ? (
        <CameraView
          ref={cameraRef}
          style={styles.fullFill}
          facing={facing}
          flash={flash}
          onMountError={(e) => setCameraError(e.message)}
        />
      ) : (
        <View style={styles.fallbackContainer}>{renderPermissionFallback()}</View>
      )}

      {/* Viewfinder Mask Overlay (shown over live camera only) */}
      {showLiveCamera ? (
        <View pointerEvents="none" style={styles.overlayWrap}>
          <View style={styles.maskTop} />
          <View style={styles.maskMiddle}>
            <View style={styles.maskSide} />
            <View style={styles.reticleBox}>
              <View style={[styles.corner, styles.cTL]} />
              <View style={[styles.corner, styles.cTR]} />
              <View style={[styles.corner, styles.cBL]} />
              <View style={[styles.corner, styles.cBR]} />
            </View>
            <View style={styles.maskSide} />
          </View>
          <View style={styles.maskBottom}>
            <Text style={styles.hintPill}>
              Align problem in frame — tap shutter to solve
            </Text>
          </View>
        </View>
      ) : null}

      {/* Top Floating HUD */}
      {!pendingPhoto && !isSolving ? (
        <View
          style={[
            styles.topHud,
            { paddingTop: Math.max(insets.top, SPACING.md) },
          ]}
        >
          <View style={styles.topRow}>
            <Pressable
              onPress={cycleFlash}
              style={styles.iconCircle}
              accessibilityLabel={`Flash mode ${flash}`}
            >
              {flash === 'off' ? (
                <ZapOff size={18} color={COLORS.textSecondary} />
              ) : (
                <Zap size={18} color={flash === 'on' ? COLORS.warning : COLORS.accent} />
              )}
              {flash === 'auto' ? <Text style={styles.miniTag}>A</Text> : null}
            </Pressable>

            <Pressable
              onPress={onOpenSettings}
              style={[
                styles.enginePill,
                hasActiveVisionKey ? styles.enginePillAi : styles.enginePillOffline,
              ]}
            >
              <Sparkles
                size={13}
                color={hasActiveVisionKey ? COLORS.accent : COLORS.warning}
              />
              <Text
                style={[
                  styles.enginePillText,
                  !hasActiveVisionKey && { color: '#FDE68A' },
                ]}
              >
                {activeEngineBadge}
              </Text>
            </Pressable>

            <Pressable
              onPress={toggleFacing}
              style={styles.iconCircle}
              accessibilityLabel="Switch camera"
            >
              <RefreshCw size={18} color={COLORS.text} />
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.subjectRow}
          >
            {SUBJECT_QUICK_FILTERS.map((opt) => {
              const selected = subjectHint === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setSubjectHint(opt.value)}
                  style={[
                    styles.subjectChip,
                    selected && styles.subjectChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.subjectChipText,
                      selected && styles.subjectChipTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Bottom Camera Dock */}
      {showLiveCamera ? (
        <View style={styles.dock}>
          <Pressable
            onPress={() => void handlePickFromGallery()}
            style={({ pressed }) => [
              styles.dockSideBtn,
              pressed && { opacity: 0.72 },
            ]}
          >
            <ImageIcon size={22} color={COLORS.text} />
            <Text style={styles.dockLabel}>Gallery</Text>
          </Pressable>

          <Pressable
            onPress={() => void handleTakePhoto()}
            disabled={isCapturing}
            accessibilityLabel="Capture photo and solve"
            style={({ pressed }) => [
              styles.shutterOuter,
              pressed && { transform: [{ scale: 0.94 }] },
              isCapturing && { opacity: 0.6 },
            ]}
          >
            <View style={styles.shutterInner}>
              <Sparkles size={24} color={COLORS.background} strokeWidth={2.4} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => onOpenManual()}
            style={({ pressed }) => [
              styles.dockSideBtn,
              pressed && { opacity: 0.72 },
            ]}
          >
            <Keyboard size={22} color={COLORS.text} />
            <Text style={styles.dockLabel}>Type</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Scanning Overlay while Vision AI solves */}
      {isSolving && solvingPhotoUri ? (
        <ScanningOverlay
          photoUri={solvingPhotoUri}
          providerLabel={`${formatProviderLabel(settings.provider)} Vision`}
          onCancel={handleCancelSolve}
        />
      ) : null}
    </View>
  );
}

const CORNER_LEN = 26;
const CORNER_THICKNESS = 4;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  fullFill: {
    ...StyleSheet.absoluteFill,
    backgroundColor: COLORS.black,
  },
  fallbackContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xxl,
    paddingTop: 110,
  },
  permissionCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 24,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  permissionIcon: {
    width: 68,
    height: 68,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  permissionTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  permissionText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  permissionPrimaryBtn: {
    marginTop: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: SPACING.xxl,
    borderRadius: RADII.pill,
    width: '100%',
  },
  permissionPrimaryText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  permissionAltRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    width: '100%',
    marginTop: SPACING.xs,
  },
  permissionAltBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.md,
    paddingVertical: 12,
  },
  permissionAltText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  overlayWrap: {
    ...StyleSheet.absoluteFill,
  },
  maskTop: {
    flex: 1.05,
    backgroundColor: 'rgba(6, 10, 19, 0.45)',
  },
  maskMiddle: {
    flexDirection: 'row',
    height: 190,
  },
  maskSide: {
    flex: 1,
    backgroundColor: 'rgba(6, 10, 19, 0.45)',
  },
  reticleBox: {
    width: '84%',
    maxWidth: 360,
    height: 190,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: CORNER_LEN,
    height: CORNER_LEN,
    borderColor: COLORS.accent,
  },
  cTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderTopLeftRadius: 10,
  },
  cTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderTopRightRadius: 10,
  },
  cBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderBottomLeftRadius: 10,
  },
  cBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderBottomRightRadius: 10,
  },
  maskBottom: {
    flex: 1.35,
    backgroundColor: 'rgba(6, 10, 19, 0.45)',
    alignItems: 'center',
    paddingTop: SPACING.lg,
  },
  hintPill: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: COLORS.overlayGlass,
    paddingVertical: 7,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  topHud: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.overlayGlass,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  miniTag: {
    color: COLORS.accent,
    fontSize: 9,
    fontWeight: '800',
    marginLeft: 1,
    marginTop: 6,
  },
  enginePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  enginePillAi: {
    backgroundColor: COLORS.overlayGlass,
    borderColor: 'rgba(34, 211, 238, 0.4)',
  },
  enginePillOffline: {
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  enginePillText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  subjectRow: {
    gap: SPACING.xs,
    justifyContent: 'center',
    flexGrow: 1,
  },
  subjectChip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.overlayGlass,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  subjectChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  subjectChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  subjectChipTextActive: {
    color: COLORS.white,
  },
  dock: {
    position: 'absolute',
    bottom: SPACING.xl,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: SPACING.lg,
  },
  dockSideBtn: {
    width: 68,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.overlayGlass,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  dockLabel: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '600',
  },
  shutterOuter: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 4,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11, 15, 26, 0.35)',
  },
  shutterInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    backgroundColor: 'rgba(11, 15, 26, 0.9)',
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  retakeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.card,
    borderRadius: RADII.md,
    paddingVertical: 14,
  },
  retakeText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  solveNowBtn: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.primary,
    borderRadius: RADII.md,
    paddingVertical: 14,
  },
  solveNowText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
});
