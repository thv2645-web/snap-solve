import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Sparkles, X } from 'lucide-react-native';
import { COLORS, RADII, SPACING } from '../constants/theme';

interface ScanningOverlayProps {
  photoUri: string;
  providerLabel: string;
  onCancel: () => void;
}

const STATUS_MESSAGES = [
  'Reading problem from photo...',
  'Parsing equations and symbols...',
  'Working through each step...',
  'Double-checking final answer...',
];

export function ScanningOverlay({
  photoUri,
  providerLabel,
  onCancel,
}: ScanningOverlayProps) {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % STATUS_MESSAGES.length);
    }, 1800);
    return () => clearInterval(timer);
  }, []);

  return (
    <View style={styles.container}>
      <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="cover" />
      <View style={styles.dimLayer}>
        <View style={styles.scanFrame}>
          <View style={[styles.corner, styles.topLeft]} />
          <View style={[styles.corner, styles.topRight]} />
          <View style={[styles.corner, styles.bottomLeft]} />
          <View style={[styles.corner, styles.bottomRight]} />

          <View style={styles.centerCard}>
            <View style={styles.iconRow}>
              <Sparkles size={18} color={COLORS.accent} />
              <Text style={styles.engineLabel}>{providerLabel}</Text>
            </View>
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.statusText}>{STATUS_MESSAGES[messageIndex]}</Text>
          </View>
        </View>

        <Pressable
          onPress={onCancel}
          style={({ pressed }) => [
            styles.cancelButton,
            pressed && { opacity: 0.75 },
          ]}
        >
          <X size={18} color={COLORS.text} />
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const CORNER_SIZE = 28;
const CORNER_WIDTH = 4;

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: COLORS.background,
    zIndex: 40,
  },
  preview: {
    ...StyleSheet.absoluteFill,
  },
  dimLayer: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(6, 10, 19, 0.74)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xxl,
    gap: SPACING.xxl,
  },
  scanFrame: {
    width: '100%',
    maxWidth: 340,
    aspectRatio: 1.15,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: COLORS.accent,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderTopLeftRadius: RADII.sm,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderTopRightRadius: RADII.sm,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderBottomLeftRadius: RADII.sm,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderBottomRightRadius: RADII.sm,
  },
  centerCard: {
    backgroundColor: 'rgba(19, 26, 42, 0.92)',
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.xl,
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.md,
    minWidth: 230,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  engineLabel: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  statusText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADII.pill,
  },
  cancelText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
});
