import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  Calculator,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  MessageSquare,
  Send,
  Sparkles,
  Star,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StepCard } from '../components/StepCard';
import { SUBJECT_LABELS } from '../constants/models';
import { COLORS, RADII, SPACING, SUBJECT_COLORS } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { askFollowUpQuestion, solveTextProblem } from '../solver/solveService';
import { FollowUpEntry, SolveResult, SolverError } from '../types/solver';
import { formatProviderLabel, formatSolutionAsText } from '../utils/formatters';

interface SolutionScreenProps {
  result: SolveResult;
  onBack: () => void;
  onScanAnother: () => void;
  onOpenSettings: () => void;
}

const FOLLOW_UP_CHIPS = [
  'Explain this more simply',
  'Check units & edge cases',
  'Give a similar practice problem',
];

export function SolutionScreen({
  result,
  onBack,
  onScanAnother,
  onOpenSettings,
}: SolutionScreenProps) {
  const insets = useSafeAreaInsets();
  const { settings, apiKeys, hasActiveVisionKey, toggleFavorite, addResult, updateResult } =
    useAppContext();

  const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>({});
  const [showPhoto, setShowPhoto] = useState(true);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedAnswer, setCopiedAnswer] = useState(false);

  // Edit & re-solve state
  const [isEditing, setIsEditing] = useState(false);
  const [editedText, setEditedText] = useState(result.problemText);
  const [isResolving, setIsResolving] = useState(false);

  // Follow-up tutor state
  const [followUpInput, setFollowUpInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);

  useEffect(() => {
    const initial: Record<number, boolean> = {};
    for (const step of result.steps) {
      initial[step.stepNumber] = true;
    }
    setExpandedSteps(initial);
    setEditedText(result.problemText);
    setIsEditing(false);
  }, [result.id, result.problemText, result.steps]);

  const subjectTheme = SUBJECT_COLORS[result.subject];
  const allExpanded = result.steps.every((s) => expandedSteps[s.stepNumber] !== false);

  const toggleAllSteps = () => {
    const next: Record<number, boolean> = {};
    for (const step of result.steps) {
      next[step.stepNumber] = !allExpanded;
    }
    setExpandedSteps(next);
  };

  const toggleStep = (stepNumber: number) => {
    setExpandedSteps((prev) => ({
      ...prev,
      [stepNumber]: prev[stepNumber] === false,
    }));
  };

  const triggerSuccessHaptic = () => {
    if (Platform.OS === 'web') return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const handleCopyAll = async () => {
    await Clipboard.setStringAsync(formatSolutionAsText(result));
    triggerSuccessHaptic();
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1800);
  };

  const handleCopyAnswer = async () => {
    await Clipboard.setStringAsync(result.finalAnswer);
    triggerSuccessHaptic();
    setCopiedAnswer(true);
    setTimeout(() => setCopiedAnswer(false), 1800);
  };

  const handleResolveEdited = async (preferOffline: boolean) => {
    const trimmed = editedText.trim();
    if (!trimmed) return;
    setIsResolving(true);
    try {
      const updated = await solveTextProblem({
        problemText: trimmed,
        settings,
        apiKeys,
        imageUri: result.imageUri,
        preferOffline,
      });
      addResult(updated);
      setIsEditing(false);
    } catch (err) {
      Alert.alert(
        'Re-solve failed',
        err instanceof SolverError || err instanceof Error
          ? err.message
          : 'Could not solve updated problem.'
      );
    } finally {
      setIsResolving(false);
    }
  };

  const handleAskFollowUp = async (questionOverride?: string) => {
    const question = (questionOverride ?? followUpInput).trim();
    if (!question || isAsking) return;

    if (!hasActiveVisionKey) {
      Alert.alert(
        'Vision AI key needed',
        'Add a Gemini or OpenAI API key in Settings to chat with the follow-up tutor.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: onOpenSettings },
        ]
      );
      return;
    }

    setIsAsking(true);
    try {
      const answer = await askFollowUpQuestion({
        result,
        question,
        settings,
        apiKeys,
      });

      const entry: FollowUpEntry = {
        id: `fu_${Date.now().toString(36)}`,
        question,
        answer,
        createdAt: new Date().toISOString(),
      };

      updateResult({
        ...result,
        followUps: [...(result.followUps ?? []), entry],
      });
      setFollowUpInput('');
    } catch (err) {
      Alert.alert(
        'Tutor Error',
        err instanceof Error ? err.message : 'Could not fetch follow-up answer.'
      );
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, SPACING.sm) },
        ]}
      >
        <Pressable onPress={onBack} style={styles.headerIconBtn} accessibilityLabel="Back">
          <ArrowLeft size={20} color={COLORS.text} />
        </Pressable>

        <View style={styles.headerCenter}>
          <View
            style={[
              styles.subjectBadge,
              {
                backgroundColor: subjectTheme.bg,
                borderColor: subjectTheme.border,
              },
            ]}
          >
            <Text style={[styles.subjectText, { color: subjectTheme.text }]}>
              {SUBJECT_LABELS[result.subject]}
            </Text>
          </View>
          <Text style={styles.topicText} numberOfLines={1}>
            {result.topic}
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => toggleFavorite(result.id)}
            style={styles.headerIconBtn}
            accessibilityLabel="Favorite solution"
          >
            <Star
              size={19}
              color={result.isFavorite ? COLORS.warning : COLORS.textSecondary}
              fill={result.isFavorite ? COLORS.warning : 'transparent'}
            />
          </Pressable>
          <Pressable
            onPress={() => void handleCopyAll()}
            style={styles.headerIconBtn}
            accessibilityLabel="Copy solution"
          >
            {copiedAll ? (
              <Check size={19} color={COLORS.success} />
            ) : (
              <Copy size={19} color={COLORS.textSecondary} />
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SPACING.xl) + 74 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Optional captured photo thumbnail */}
        {result.imageUri ? (
          <View style={styles.photoWrap}>
            <Pressable
              onPress={() => setShowPhoto((prev) => !prev)}
              style={styles.photoToggle}
            >
              <Text style={styles.photoToggleText}>
                {showPhoto ? 'Hide captured photo' : 'Show captured photo'}
              </Text>
            </Pressable>
            {showPhoto ? (
              <Image
                source={{ uri: result.imageUri }}
                style={styles.photo}
                resizeMode="contain"
              />
            ) : null}
          </View>
        ) : null}

        {/* Detected Problem */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardLabel}>Problem</Text>
            <Pressable
              onPress={() => setIsEditing((prev) => !prev)}
              style={styles.inlineLink}
            >
              <Edit3 size={14} color={COLORS.accent} />
              <Text style={styles.inlineLinkText}>
                {isEditing ? 'Cancel' : 'Edit & Re-solve'}
              </Text>
            </Pressable>
          </View>

          {isEditing ? (
            <View style={styles.editBlock}>
              <TextInput
                value={editedText}
                onChangeText={setEditedText}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.editInput}
              />
              <View style={styles.editBtnRow}>
                <Pressable
                  disabled={isResolving}
                  onPress={() => void handleResolveEdited(true)}
                  style={[styles.resolveBtn, styles.resolveOffline]}
                >
                  {isResolving ? (
                    <ActivityIndicator size="small" color={COLORS.background} />
                  ) : (
                    <Calculator size={15} color={COLORS.background} />
                  )}
                  <Text style={styles.resolveOfflineText}>Offline</Text>
                </Pressable>
                {hasActiveVisionKey ? (
                  <Pressable
                    disabled={isResolving}
                    onPress={() => void handleResolveEdited(false)}
                    style={[styles.resolveBtn, styles.resolveAi]}
                  >
                    {isResolving ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <Sparkles size={15} color={COLORS.white} />
                    )}
                    <Text style={styles.resolveAiText}>Re-solve with AI</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : (
            <Text style={styles.problemText} selectable>
              {result.problemText}
            </Text>
          )}
        </View>

        {/* Final Answer Hero Card */}
        <View style={styles.answerCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.answerLabelRow}>
              <CheckCircle2 size={18} color={COLORS.success} />
              <Text style={styles.answerLabel}>Final Answer</Text>
            </View>
            <Pressable
              onPress={() => void handleCopyAnswer()}
              style={styles.copyChip}
            >
              {copiedAnswer ? (
                <Check size={13} color={COLORS.success} />
              ) : (
                <Copy size={13} color={COLORS.textSecondary} />
              )}
              <Text style={styles.copyChipText}>
                {copiedAnswer ? 'Copied' : 'Copy'}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.answerText} selectable>
            {result.finalAnswer}
          </Text>

          {result.verification ? (
            <Text style={styles.verificationText} selectable>
              Check: {result.verification}
            </Text>
          ) : null}

          <View style={styles.metaRow}>
            <Text style={styles.metaBadge}>
              {formatProviderLabel(result.solverUsed.provider)} · {result.solverUsed.model}
            </Text>
            <Text
              style={[
                styles.metaBadge,
                result.confidence === 'low' && { color: COLORS.warning },
              ]}
            >
              Confidence: {result.confidence}
            </Text>
          </View>
        </View>

        {/* Step-by-Step Breakdown */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Step-by-step solution ({result.steps.length})
          </Text>
          <Pressable onPress={toggleAllSteps}>
            <Text style={styles.inlineLinkText}>
              {allExpanded ? 'Collapse all' : 'Expand all'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.stepsList}>
          {result.steps.map((step) => (
            <StepCard
              key={step.stepNumber}
              step={step}
              expanded={expandedSteps[step.stepNumber] !== false}
              onToggle={() => toggleStep(step.stepNumber)}
            />
          ))}
        </View>

        {/* Key Concepts */}
        {result.keyConcepts.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Key Concepts</Text>
            <View style={styles.conceptWrap}>
              {result.keyConcepts.map((concept) => (
                <View key={concept} style={styles.conceptPill}>
                  <Text style={styles.conceptText}>{concept}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* Follow-up Tutor */}
        <View style={styles.card}>
          <View style={styles.answerLabelRow}>
            <MessageSquare size={16} color={COLORS.accent} />
            <Text style={styles.cardLabel}>Ask a follow-up</Text>
          </View>

          {result.followUps && result.followUps.length > 0 ? (
            <View style={styles.followUpList}>
              {result.followUps.map((item) => (
                <View key={item.id} style={styles.followUpItem}>
                  <Text style={styles.followUpQ}>You: {item.question}</Text>
                  <Text style={styles.followUpA} selectable>
                    {item.answer}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {FOLLOW_UP_CHIPS.map((prompt) => (
              <Pressable
                key={prompt}
                disabled={isAsking}
                onPress={() => void handleAskFollowUp(prompt)}
                style={styles.quickChip}
              >
                <Text style={styles.quickChipText}>{prompt}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.askRow}>
            <TextInput
              value={followUpInput}
              onChangeText={setFollowUpInput}
              placeholder={
                hasActiveVisionKey
                  ? 'Ask why a step works...'
                  : 'Add an AI key in Settings for tutor Q&A'
              }
              placeholderTextColor={COLORS.textMuted}
              style={styles.askInput}
              onSubmitEditing={() => void handleAskFollowUp()}
              returnKeyType="send"
            />
            <Pressable
              disabled={isAsking || !followUpInput.trim()}
              onPress={() => void handleAskFollowUp()}
              style={[
                styles.sendBtn,
                (!followUpInput.trim() || isAsking) && { opacity: 0.45 },
              ]}
            >
              {isAsking ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Send size={17} color={COLORS.white} />
              )}
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Sticky CTA */}
      <View
        style={[
          styles.stickyFooter,
          { paddingBottom: Math.max(insets.bottom, SPACING.md) },
        ]}
      >
        <Pressable
          onPress={onScanAnother}
          style={({ pressed }) => [
            styles.scanAnotherBtn,
            pressed && { opacity: 0.88 },
          ]}
        >
          <Camera size={18} color={COLORS.background} strokeWidth={2.4} />
          <Text style={styles.scanAnotherText}>Scan Another Problem</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
    gap: SPACING.sm,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  subjectBadge: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  subjectText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  topicText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 6,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  photoWrap: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.lg,
    overflow: 'hidden',
  },
  photoToggle: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  photoToggleText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  photo: {
    width: '100%',
    height: 160,
    backgroundColor: COLORS.black,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  cardLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  inlineLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  inlineLinkText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  problemText: {
    color: COLORS.text,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '500',
  },
  editBlock: {
    gap: SPACING.sm,
  },
  editInput: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.md,
    color: COLORS.text,
    padding: SPACING.md,
    fontSize: 15,
    minHeight: 68,
    textAlignVertical: 'top',
  },
  editBtnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  resolveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADII.md,
  },
  resolveOffline: {
    backgroundColor: COLORS.accent,
  },
  resolveOfflineText: {
    color: COLORS.background,
    fontSize: 13,
    fontWeight: '700',
  },
  resolveAi: {
    backgroundColor: COLORS.primary,
  },
  resolveAiText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  answerCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(16, 185, 129, 0.45)',
    borderRadius: RADII.xl,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  answerLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  answerLabel: {
    color: COLORS.success,
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  copyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.card,
  },
  copyChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  answerText: {
    color: COLORS.text,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '800',
  },
  verificationText: {
    color: '#A7F3D0',
    fontSize: 13,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: 4,
  },
  metaBadge: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.xs,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  stepsList: {
    gap: SPACING.sm,
  },
  conceptWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  conceptPill: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.35)',
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  conceptText: {
    color: '#C7D2FE',
    fontSize: 12,
    fontWeight: '600',
  },
  followUpList: {
    gap: SPACING.sm,
  },
  followUpItem: {
    backgroundColor: COLORS.background,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  followUpQ: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  followUpA: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  chipRow: {
    gap: SPACING.xs,
  },
  quickChip: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quickChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  askRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  askInput: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.md,
    color: COLORS.text,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickyFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    backgroundColor: 'rgba(11, 15, 26, 0.94)',
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  scanAnotherBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.accent,
    borderRadius: RADII.md,
    paddingVertical: 14,
  },
  scanAnotherText: {
    color: COLORS.background,
    fontSize: 15,
    fontWeight: '800',
  },
});
