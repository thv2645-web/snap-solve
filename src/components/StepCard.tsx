import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { COLORS, RADII, SPACING } from '../constants/theme';
import { SolveStep } from '../types/solver';

interface StepCardProps {
  step: SolveStep;
  expanded: boolean;
  onToggle: () => void;
}

export function StepCard({ step, expanded, onToggle }: StepCardProps) {
  return (
    <Pressable
      onPress={onToggle}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.headerRow}>
        <View style={styles.stepBadge}>
          <Text style={styles.stepBadgeText}>{step.stepNumber}</Text>
        </View>
        <Text style={styles.title} numberOfLines={expanded ? undefined : 1}>
          {step.title}
        </Text>
        {expanded ? (
          <ChevronUp size={18} color={COLORS.textMuted} />
        ) : (
          <ChevronDown size={18} color={COLORS.textMuted} />
        )}
      </View>

      {expanded && (
        <View style={styles.body}>
          {step.expression ? (
            <View style={styles.expressionBox}>
              <Text style={styles.expressionText} selectable>
                {step.expression}
              </Text>
            </View>
          ) : null}
          <Text style={styles.explanation} selectable>
            {step.explanation}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  cardPressed: {
    borderColor: COLORS.primary,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {
    color: '#A5B4FC',
    fontSize: 13,
    fontWeight: '700',
  },
  title: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  body: {
    paddingLeft: 34,
    gap: SPACING.sm,
  },
  expressionBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.accent,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  expressionText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'monospace',
    }),
  },
  explanation: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
});
