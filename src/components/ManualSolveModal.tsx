import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AlertTriangle,
  Calculator,
  Settings,
  Sparkles,
  X,
} from 'lucide-react-native';
import { SAMPLE_PROBLEMS } from '../constants/models';
import { COLORS, RADII, SPACING } from '../constants/theme';
import { solveTextProblem } from '../solver/solveService';
import { ApiKeyMap, AppSettings, SolveResult, SolverError } from '../types/solver';

interface ManualSolveModalProps {
  visible: boolean;
  onClose: () => void;
  onSolved: (result: SolveResult) => void;
  onOpenSettings: () => void;
  settings: AppSettings;
  apiKeys: ApiKeyMap;
  hasActiveVisionKey: boolean;
  photoUri?: string;
  notice?: string;
  initialText?: string;
}

const MATH_SYMBOLS = ['x', 'y', '=', '^2', 'sqrt(', '(', ')', '/', 'd/dx ', 'pi', ';'];

export function ManualSolveModal({
  visible,
  onClose,
  onSolved,
  onOpenSettings,
  settings,
  apiKeys,
  hasActiveVisionKey,
  photoUri,
  notice,
  initialText = '',
}: ManualSolveModalProps) {
  const [text, setText] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const [busyMode, setBusyMode] = useState<'offline' | 'ai' | null>(null);

  useEffect(() => {
    if (visible) {
      setText(initialText);
      setError(null);
      setBusyMode(null);
    }
  }, [visible, initialText]);

  const handleInsertSymbol = (sym: string) => {
    setText((prev) => `${prev}${sym}`);
    setError(null);
  };

  const runSolve = async (preferOffline: boolean) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Enter an equation, expression, or STEM problem first.');
      return;
    }

    setError(null);
    setBusyMode(preferOffline ? 'offline' : 'ai');
    try {
      const result = await solveTextProblem({
        problemText: trimmed,
        settings,
        apiKeys,
        imageUri: photoUri,
        preferOffline,
      });
      onSolved(result);
    } catch (err) {
      if (err instanceof SolverError) {
        setError(err.message);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Could not solve this problem. Please check your input.'
        );
      }
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Calculator size={20} color={COLORS.accent} />
              <Text style={styles.title}>
                {photoUri ? 'Solve from Photo / Offline' : 'Type or Try a Problem'}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeButton}
              accessibilityLabel="Close modal"
            >
              <X size={20} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {notice ? (
              <View style={styles.noticeBox}>
                <AlertTriangle size={18} color={COLORS.warning} />
                <View style={styles.noticeBody}>
                  <Text style={styles.noticeText}>{notice}</Text>
                  <Pressable
                    onPress={() => {
                      onClose();
                      onOpenSettings();
                    }}
                    style={styles.settingsLink}
                  >
                    <Settings size={14} color={COLORS.accent} />
                    <Text style={styles.settingsLinkText}>Open Settings</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {photoUri ? (
              <View style={styles.photoCard}>
                <Image
                  source={{ uri: photoUri }}
                  style={styles.photoPreview}
                  resizeMode="contain"
                />
                <Text style={styles.photoHint}>
                  Captured photo reference — type the equation below to solve offline
                </Text>
              </View>
            ) : null}

            <Text style={styles.sectionLabel}>Problem or equation</Text>
            <TextInput
              value={text}
              onChangeText={(val) => {
                setText(val);
                if (error) setError(null);
              }}
              placeholder="e.g. 2x^2 - 7x + 3 = 0  or  9.8 m/s^2 * 5 kg"
              placeholderTextColor={COLORS.textMuted}
              multiline
              autoCorrect={false}
              autoCapitalize="none"
              style={styles.input}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.symbolRow}
              keyboardShouldPersistTaps="handled"
            >
              {MATH_SYMBOLS.map((sym) => (
                <Pressable
                  key={sym}
                  onPress={() => handleInsertSymbol(sym)}
                  style={({ pressed }) => [
                    styles.symbolChip,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Text style={styles.symbolText}>{sym.trim()}</Text>
                </Pressable>
              ))}
            </ScrollView>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.actionRow}>
              <Pressable
                disabled={busyMode !== null}
                onPress={() => void runSolve(true)}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  styles.offlineBtn,
                  (pressed || busyMode !== null) && styles.btnDim,
                ]}
              >
                {busyMode === 'offline' ? (
                  <ActivityIndicator size="small" color={COLORS.background} />
                ) : (
                  <Calculator size={18} color={COLORS.background} />
                )}
                <Text style={styles.offlineBtnText}>Solve Offline</Text>
              </Pressable>

              {hasActiveVisionKey ? (
                <Pressable
                  disabled={busyMode !== null}
                  onPress={() => void runSolve(false)}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    styles.aiBtn,
                    (pressed || busyMode !== null) && styles.btnDim,
                  ]}
                >
                  {busyMode === 'ai' ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <Sparkles size={18} color={COLORS.white} />
                  )}
                  <Text style={styles.aiBtnText}>Solve with AI</Text>
                </Pressable>
              ) : null}
            </View>

            <Text style={[styles.sectionLabel, { marginTop: SPACING.lg }]}>
              Quick offline samples
            </Text>
            <View style={styles.sampleGrid}>
              {SAMPLE_PROBLEMS.map((sample) => (
                <Pressable
                  key={sample.id}
                  onPress={() => {
                    setText(sample.expression);
                    setError(null);
                  }}
                  style={({ pressed }) => [
                    styles.sampleChip,
                    pressed && { borderColor: COLORS.accent },
                  ]}
                >
                  <Text style={styles.sampleLabel}>{sample.label}</Text>
                  <Text style={styles.sampleExpr} numberOfLines={1}>
                    {sample.expression}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: COLORS.cardBorder,
    maxHeight: '90%',
    paddingBottom: SPACING.xl,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.cardBorder,
    alignSelf: 'center',
    marginTop: SPACING.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  title: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '700',
  },
  closeButton: {
    padding: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.card,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  noticeBox: {
    flexDirection: 'row',
    gap: SPACING.sm,
    backgroundColor: COLORS.warningSoft,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  noticeBody: {
    flex: 1,
    gap: SPACING.xs,
  },
  noticeText: {
    color: '#FDE68A',
    fontSize: 13,
    lineHeight: 19,
  },
  settingsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  settingsLinkText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  photoCard: {
    backgroundColor: COLORS.background,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: 'hidden',
  },
  photoPreview: {
    width: '100%',
    height: 150,
    backgroundColor: COLORS.black,
  },
  photoHint: {
    color: COLORS.textMuted,
    fontSize: 12,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  },
  sectionLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.md,
    color: COLORS.text,
    fontSize: 16,
    padding: SPACING.md,
    minHeight: 74,
    textAlignVertical: 'top',
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'monospace',
    }),
  },
  symbolRow: {
    gap: SPACING.xs,
    paddingVertical: 2,
  },
  symbolChip: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  symbolText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'monospace',
    }),
  },
  errorBox: {
    backgroundColor: COLORS.errorSoft,
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.35)',
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  errorText: {
    color: '#FDA4AF',
    fontSize: 13,
    lineHeight: 19,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: 14,
    borderRadius: RADII.md,
  },
  offlineBtn: {
    backgroundColor: COLORS.accent,
  },
  offlineBtnText: {
    color: COLORS.background,
    fontSize: 15,
    fontWeight: '700',
  },
  aiBtn: {
    backgroundColor: COLORS.primary,
  },
  aiBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  btnDim: {
    opacity: 0.7,
  },
  sampleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  sampleChip: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.md,
    padding: SPACING.sm,
    gap: 2,
  },
  sampleLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  sampleExpr: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'monospace',
    }),
  },
});
