import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Trash2,
  WifiOff,
  XCircle,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  EXPLANATION_STYLE_OPTIONS,
  GEMINI_MODEL_PRESETS,
  OPENAI_MODEL_PRESETS,
  SUBJECT_OPTIONS,
} from '../constants/models';
import { COLORS, RADII, SPACING } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { testGeminiConnection } from '../solver/geminiProvider';
import { testOpenAIConnection } from '../solver/openaiProvider';
import { SolverProvider, VisionProvider } from '../types/solver';

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const {
    settings,
    apiKeys,
    history,
    updateSettings,
    saveProviderApiKey,
    clearProviderApiKey,
    clearHistory,
  } = useAppContext();

  const activeVisionProvider: VisionProvider | null =
    settings.provider === 'gemini' || settings.provider === 'openai'
      ? settings.provider
      : null;

  const [keyDraft, setKeyDraft] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [testState, setTestState] = useState<{
    status: 'idle' | 'testing' | 'ok' | 'error';
    message?: string;
  }>({ status: 'idle' });

  useEffect(() => {
    if (activeVisionProvider) {
      setKeyDraft(apiKeys[activeVisionProvider] ?? '');
    } else {
      setKeyDraft('');
    }
    setTestState({ status: 'idle' });
    setShowKey(false);
  }, [activeVisionProvider, apiKeys]);

  const activeModel =
    settings.provider === 'gemini' ? settings.geminiModel : settings.openaiModel;
  const presets =
    settings.provider === 'gemini' ? GEMINI_MODEL_PRESETS : OPENAI_MODEL_PRESETS;

  const handleSaveKey = async () => {
    if (!activeVisionProvider) return;
    setSavingKey(true);
    setTestState({ status: 'idle' });
    try {
      await saveProviderApiKey(activeVisionProvider, keyDraft);
      setTestState({
        status: 'ok',
        message: keyDraft.trim()
          ? 'API key saved securely on this device.'
          : 'API key cleared.',
      });
    } catch (err) {
      setTestState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to save API key.',
      });
    } finally {
      setSavingKey(false);
    }
  };

  const handleClearKey = async () => {
    if (!activeVisionProvider) return;
    await clearProviderApiKey(activeVisionProvider);
    setKeyDraft('');
    setTestState({ status: 'idle' });
  };

  const handleTestConnection = async () => {
    if (!activeVisionProvider) return;
    const candidate = keyDraft.trim() || apiKeys[activeVisionProvider] || '';
    if (!candidate) {
      setTestState({
        status: 'error',
        message: 'Paste an API key first to test the connection.',
      });
      return;
    }

    setTestState({ status: 'testing' });
    try {
      const res =
        activeVisionProvider === 'gemini'
          ? await testGeminiConnection(candidate, activeModel)
          : await testOpenAIConnection(candidate, activeModel);
      setTestState({ status: 'ok', message: res.message });
    } catch (err) {
      setTestState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Connection test failed.',
      });
    }
  };

  const handleClearHistoryConfirm = () => {
    if (history.length === 0) return;
    Alert.alert(
      'Clear solved history?',
      `This will remove all ${history.length} saved solutions from this device.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear All', style: 'destructive', onPress: clearHistory },
      ]
    );
  };

  const providerCards: Array<{
    key: SolverProvider;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    statusDot?: boolean;
  }> = [
    {
      key: 'gemini',
      title: 'Google Gemini',
      subtitle: 'Multimodal vision & fast STEM reasoning',
      icon: <Sparkles size={18} color={COLORS.accent} />,
      statusDot: Boolean(apiKeys.gemini),
    },
    {
      key: 'openai',
      title: 'OpenAI',
      subtitle: 'Responses API vision for complex problems',
      icon: <Cpu size={18} color="#A5B4FC" />,
      statusDot: Boolean(apiKeys.openai),
    },
    {
      key: 'offline',
      title: 'Offline Math Only',
      subtitle: 'Solve typed equations locally with zero API key',
      icon: <WifiOff size={18} color={COLORS.warning} />,
      statusDot: true,
    },
  ];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Math.max(insets.top, SPACING.md),
          paddingBottom: SPACING.xxxl,
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.pageTitle}>Settings</Text>
      <Text style={styles.pageSubtitle}>
        Configure Vision AI solving, models, and local preferences
      </Text>

      {/* Provider Selection */}
      <Text style={styles.sectionTitle}>Solver Engine</Text>
      <View style={styles.providerList}>
        {providerCards.map((p) => {
          const selected = settings.provider === p.key;
          return (
            <Pressable
              key={p.key}
              onPress={() => updateSettings({ provider: p.key })}
              style={[styles.providerCard, selected && styles.providerCardActive]}
            >
              <View style={styles.providerIcon}>{p.icon}</View>
              <View style={styles.providerBody}>
                <View style={styles.providerTopRow}>
                  <Text style={styles.providerTitle}>{p.title}</Text>
                  <View
                    style={[
                      styles.statusPill,
                      p.statusDot ? styles.statusReady : styles.statusMissing,
                    ]}
                  >
                    <Text style={styles.statusPillText}>
                      {p.key === 'offline'
                        ? 'Built-in'
                        : p.statusDot
                        ? 'Key saved'
                        : 'No key'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.providerSubtitle}>{p.subtitle}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* API Key & Model Config */}
      {activeVisionProvider ? (
        <View style={styles.panel}>
          <View style={styles.panelHeader}>
            <KeyRound size={16} color={COLORS.accent} />
            <Text style={styles.panelTitle}>
              {activeVisionProvider === 'gemini' ? 'Gemini' : 'OpenAI'} API Key
            </Text>
          </View>

          <View style={styles.keyInputRow}>
            <TextInput
              value={keyDraft}
              onChangeText={(val) => {
                setKeyDraft(val);
                if (testState.status !== 'idle') setTestState({ status: 'idle' });
              }}
              secureTextEntry={!showKey}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={
                activeVisionProvider === 'gemini'
                  ? 'Paste Google AI Studio key...'
                  : 'Paste OpenAI secret key...'
              }
              placeholderTextColor={COLORS.textMuted}
              style={styles.keyInput}
            />
            <Pressable
              onPress={() => setShowKey((prev) => !prev)}
              style={styles.eyeBtn}
              accessibilityLabel={showKey ? 'Hide API key' : 'Show API key'}
            >
              {showKey ? (
                <EyeOff size={18} color={COLORS.textSecondary} />
              ) : (
                <Eye size={18} color={COLORS.textSecondary} />
              )}
            </Pressable>
          </View>

          <View style={styles.secureNote}>
            <ShieldCheck size={14} color={COLORS.success} />
            <Text style={styles.secureNoteText}>
              Stored on-device in Keychain / Keystore via expo-secure-store.
            </Text>
          </View>

          <View style={styles.keyBtnRow}>
            <Pressable
              disabled={savingKey}
              onPress={() => void handleSaveKey()}
              style={[styles.actionBtn, styles.saveBtn]}
            >
              {savingKey ? (
                <ActivityIndicator size="small" color={COLORS.background} />
              ) : (
                <Text style={styles.saveBtnText}>Save Key</Text>
              )}
            </Pressable>
            <Pressable
              disabled={testState.status === 'testing'}
              onPress={() => void handleTestConnection()}
              style={[styles.actionBtn, styles.testBtn]}
            >
              {testState.status === 'testing' ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.testBtnText}>Test</Text>
              )}
            </Pressable>
            <Pressable
              onPress={() => void handleClearKey()}
              style={styles.clearIconBtn}
              accessibilityLabel="Clear API key"
            >
              <Trash2 size={17} color={COLORS.error} />
            </Pressable>
          </View>

          {testState.status === 'ok' || testState.status === 'error' ? (
            <View
              style={[
                styles.feedbackBox,
                testState.status === 'ok' ? styles.feedbackOk : styles.feedbackErr,
              ]}
            >
              {testState.status === 'ok' ? (
                <CheckCircle2 size={15} color={COLORS.success} />
              ) : (
                <XCircle size={15} color={COLORS.error} />
              )}
              <Text style={styles.feedbackText}>{testState.message}</Text>
            </View>
          ) : null}

          <Text style={[styles.panelTitle, { marginTop: SPACING.md }]}>Model</Text>
          <View style={styles.presetGrid}>
            {presets.map((preset) => {
              const selected = activeModel === preset.id;
              return (
                <Pressable
                  key={preset.id}
                  onPress={() =>
                    updateSettings(
                      activeVisionProvider === 'gemini'
                        ? { geminiModel: preset.id }
                        : { openaiModel: preset.id }
                    )
                  }
                  style={[styles.presetCard, selected && styles.presetCardActive]}
                >
                  <View style={styles.providerTopRow}>
                    <Text style={styles.presetLabel}>{preset.label}</Text>
                    {preset.recommended ? (
                      <Text style={styles.recBadge}>Default</Text>
                    ) : null}
                  </View>
                  <Text style={styles.presetDesc}>{preset.description}</Text>
                  <Text style={styles.presetId}>{preset.id}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.inputLabel}>Custom model ID</Text>
          <TextInput
            value={activeModel}
            onChangeText={(val) =>
              updateSettings(
                activeVisionProvider === 'gemini'
                  ? { geminiModel: val }
                  : { openaiModel: val }
              )
            }
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.customModelInput}
          />
        </View>
      ) : (
        <View style={styles.panel}>
          <Text style={styles.providerSubtitle}>
            Offline Math mode runs directly on your device using mathjs — supporting
            arithmetic, scientific expressions, unit conversions, linear & quadratic
            equations, 2×2 systems, derivatives, and simplification.
          </Text>
        </View>
      )}

      {/* Preferences */}
      <Text style={styles.sectionTitle}>Preferences</Text>
      <View style={styles.panel}>
        <Text style={styles.inputLabel}>Default subject hint</Text>
        <View style={styles.chipWrap}>
          {SUBJECT_OPTIONS.map((opt) => {
            const selected = settings.defaultSubject === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => updateSettings({ defaultSubject: opt.value })}
                style={[styles.chip, selected && styles.chipActive]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.inputLabel, { marginTop: SPACING.sm }]}>
          Explanation style
        </Text>
        <View style={styles.styleList}>
          {EXPLANATION_STYLE_OPTIONS.map((opt) => {
            const selected = settings.explanationStyle === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => updateSettings({ explanationStyle: opt.value })}
                style={[styles.styleRow, selected && styles.styleRowActive]}
              >
                <Text style={styles.styleLabel}>{opt.label}</Text>
                <Text style={styles.styleDesc}>{opt.description}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchTextWrap}>
            <Text style={styles.switchTitle}>Auto-solve on capture</Text>
            <Text style={styles.switchSubtitle}>
              Immediately solve as soon as you tap the shutter button
            </Text>
          </View>
          <Switch
            value={settings.autoSolveOnCapture}
            onValueChange={(val) => updateSettings({ autoSolveOnCapture: val })}
            trackColor={{ false: COLORS.cardBorder, true: COLORS.primary }}
            thumbColor={COLORS.white}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchTextWrap}>
            <Text style={styles.switchTitle}>Save photo thumbnails</Text>
            <Text style={styles.switchSubtitle}>
              Store compressed scans in History so you can revisit them
            </Text>
          </View>
          <Switch
            value={settings.saveThumbnails}
            onValueChange={(val) => updateSettings({ saveThumbnails: val })}
            trackColor={{ false: COLORS.cardBorder, true: COLORS.primary }}
            thumbColor={COLORS.white}
          />
        </View>
      </View>

      {/* Danger Zone */}
      <Text style={styles.sectionTitle}>Data</Text>
      <View style={styles.panel}>
        <Pressable
          disabled={history.length === 0}
          onPress={handleClearHistoryConfirm}
          style={[styles.dangerBtn, history.length === 0 && { opacity: 0.45 }]}
        >
          <Trash2 size={17} color={COLORS.error} />
          <Text style={styles.dangerBtnText}>
            Clear Solved History ({history.length})
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  pageTitle: {
    color: COLORS.text,
    fontSize: 26,
    fontWeight: '800',
  },
  pageSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: -SPACING.sm,
  },
  sectionTitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginTop: SPACING.sm,
  },
  providerList: {
    gap: SPACING.sm,
  },
  providerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.lg,
    padding: SPACING.md,
  },
  providerCardActive: {
    borderColor: COLORS.accent,
    backgroundColor: 'rgba(34, 211, 238, 0.08)',
  },
  providerIcon: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerBody: {
    flex: 1,
    gap: 2,
  },
  providerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.xs,
  },
  providerTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  providerSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  statusReady: {
    backgroundColor: COLORS.successSoft,
  },
  statusMissing: {
    backgroundColor: COLORS.warningSoft,
  },
  statusPillText: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: '700',
  },
  panel: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  panelTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  keyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.md,
    paddingLeft: SPACING.md,
  },
  keyInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    paddingVertical: 11,
  },
  eyeBtn: {
    padding: SPACING.md,
  },
  secureNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  secureNoteText: {
    color: COLORS.textMuted,
    fontSize: 12,
    flex: 1,
  },
  keyBtnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    backgroundColor: COLORS.accent,
  },
  saveBtnText: {
    color: COLORS.background,
    fontSize: 14,
    fontWeight: '800',
  },
  testBtn: {
    backgroundColor: COLORS.primary,
  },
  testBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  clearIconBtn: {
    width: 44,
    borderRadius: RADII.md,
    backgroundColor: COLORS.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    borderRadius: RADII.md,
    padding: SPACING.sm,
  },
  feedbackOk: {
    backgroundColor: COLORS.successSoft,
  },
  feedbackErr: {
    backgroundColor: COLORS.errorSoft,
  },
  feedbackText: {
    color: COLORS.text,
    fontSize: 12,
    flex: 1,
  },
  presetGrid: {
    gap: SPACING.xs,
  },
  presetCard: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.md,
    padding: SPACING.sm,
    gap: 2,
  },
  presetCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  presetLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  recBadge: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '700',
  },
  presetDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  presetId: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  customModelInput: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.md,
    color: COLORS.text,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    fontSize: 13,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  chip: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  chipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#A5B4FC',
  },
  styleList: {
    gap: SPACING.xs,
  },
  styleRow: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.md,
    padding: SPACING.sm,
    gap: 2,
  },
  styleRowActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
  },
  styleLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  styleDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  switchTextWrap: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  switchSubtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.errorSoft,
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.35)',
    borderRadius: RADII.md,
    paddingVertical: 12,
  },
  dangerBtnText: {
    color: '#FDA4AF',
    fontSize: 14,
    fontWeight: '700',
  },
});
