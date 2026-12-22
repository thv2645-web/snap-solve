import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Atom,
  Calculator,
  Camera,
  Clock,
  FlaskConical,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SUBJECT_LABELS } from '../constants/models';
import { COLORS, RADII, SPACING, SUBJECT_COLORS } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { SolveResult, SubjectCategory } from '../types/solver';
import { formatProviderLabel, formatRelativeTime } from '../utils/formatters';

interface HistoryScreenProps {
  onSelectResult: (result: SolveResult) => void;
  onGoToScan: () => void;
}

type HistoryFilter = 'all' | 'favorites' | 'math' | 'physics' | 'chemistry';

const FILTERS: Array<{ key: HistoryFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'favorites', label: 'Favorites' },
  { key: 'math', label: 'Math' },
  { key: 'physics', label: 'Physics' },
  { key: 'chemistry', label: 'Chemistry' },
];

function renderSubjectIcon(subject: SubjectCategory, color: string) {
  if (subject === 'physics') return <Atom size={20} color={color} />;
  if (subject === 'chemistry') return <FlaskConical size={20} color={color} />;
  return <Calculator size={20} color={color} />;
}

export function HistoryScreen({ onSelectResult, onGoToScan }: HistoryScreenProps) {
  const insets = useSafeAreaInsets();
  const { history, toggleFavorite, deleteResult } = useAppContext();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((item) => {
      if (filter === 'favorites' && !item.isFavorite) return false;
      if (
        filter !== 'all' &&
        filter !== 'favorites' &&
        item.subject !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.problemText.toLowerCase().includes(q) ||
        item.finalAnswer.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q)
      );
    });
  }, [history, query, filter]);

  const renderItem = ({ item }: { item: SolveResult }) => {
    const theme = SUBJECT_COLORS[item.subject];
    return (
      <Pressable
        onPress={() => onSelectResult(item)}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        {item.imageUri ? (
          <Image source={{ uri: item.imageUri }} style={styles.thumbnail} />
        ) : (
          <View
            style={[
              styles.thumbPlaceholder,
              { backgroundColor: theme.bg, borderColor: theme.border },
            ]}
          >
            {renderSubjectIcon(item.subject, theme.text)}
          </View>
        )}

        <View style={styles.cardContent}>
          <View style={styles.cardTopRow}>
            <Text style={[styles.subjectMini, { color: theme.text }]}>
              {SUBJECT_LABELS[item.subject]} · {item.topic}
            </Text>
            <Text style={styles.timeText}>{formatRelativeTime(item.createdAt)}</Text>
          </View>

          <Text style={styles.problemPreview} numberOfLines={1}>
            {item.problemText}
          </Text>
          <Text style={styles.answerPreview} numberOfLines={1}>
            = {item.finalAnswer}
          </Text>

          <View style={styles.cardBottomRow}>
            <Text style={styles.solverTag}>
              {formatProviderLabel(item.solverUsed.provider)}
            </Text>
            <View style={styles.itemActions}>
              <Pressable
                onPress={() => toggleFavorite(item.id)}
                hitSlop={8}
                accessibilityLabel="Toggle favorite"
              >
                <Star
                  size={16}
                  color={item.isFavorite ? COLORS.warning : COLORS.textMuted}
                  fill={item.isFavorite ? COLORS.warning : 'transparent'}
                />
              </Pressable>
              <Pressable
                onPress={() => deleteResult(item.id)}
                hitSlop={8}
                accessibilityLabel="Delete item"
              >
                <Trash2 size={16} color={COLORS.textMuted} />
              </Pressable>
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, SPACING.md) }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Solved History</Text>
        <Text style={styles.subtitle}>{history.length} saved</Text>
      </View>

      <View style={styles.searchWrap}>
        <Search size={17} color={COLORS.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search equations, topics, or answers..."
          placeholderTextColor={COLORS.textMuted}
          style={styles.searchInput}
        />
        {query.length > 0 ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <X size={16} color={COLORS.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text
                style={[styles.filterText, active && styles.filterTextActive]}
              >
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          filtered.length === 0 && styles.emptyListContent,
        ]}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Clock size={30} color={COLORS.textMuted} />
            </View>
            <Text style={styles.emptyTitle}>
              {history.length === 0 ? 'No problems solved yet' : 'No matching results'}
            </Text>
            <Text style={styles.emptyText}>
              {history.length === 0
                ? 'Snap a photo of any homework problem or try an offline sample to build your study history.'
                : 'Try adjusting your search query or subject filter.'}
            </Text>
            {history.length === 0 ? (
              <Pressable onPress={onGoToScan} style={styles.emptyCta}>
                <Camera size={18} color={COLORS.background} />
                <Text style={styles.emptyCtaText}>Scan First Problem</Text>
              </Pressable>
            ) : null}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  title: {
    color: COLORS.text,
    fontSize: 26,
    fontWeight: '800',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.md,
    marginHorizontal: SPACING.lg,
    paddingHorizontal: SPACING.md,
    height: 44,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
  },
  filterScroll: {
    flexGrow: 0,
    marginTop: SPACING.sm,
  },
  filterRow: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.xs,
    paddingBottom: SPACING.sm,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  filterChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  filterText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  filterTextActive: {
    color: '#A5B4FC',
  },
  listContent: {
    padding: SPACING.lg,
    paddingTop: SPACING.sm,
    gap: SPACING.sm,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    flexDirection: 'row',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADII.lg,
    padding: SPACING.md,
  },
  cardPressed: {
    borderColor: COLORS.accent,
  },
  thumbnail: {
    width: 62,
    height: 62,
    borderRadius: RADII.md,
    backgroundColor: COLORS.black,
  },
  thumbPlaceholder: {
    width: 62,
    height: 62,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
    gap: 3,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.xs,
  },
  subjectMini: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
  },
  timeText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  problemPreview: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  answerPreview: {
    color: COLORS.success,
    fontSize: 13,
    fontWeight: '700',
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  solverTag: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  itemActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: SPACING.xxl,
    gap: SPACING.sm,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  emptyCta: {
    marginTop: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.accent,
    paddingHorizontal: SPACING.xl,
    paddingVertical: 12,
    borderRadius: RADII.pill,
  },
  emptyCtaText: {
    color: COLORS.background,
    fontSize: 14,
    fontWeight: '800',
  },
});
