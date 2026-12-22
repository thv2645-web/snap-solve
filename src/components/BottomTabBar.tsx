import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, Clock, SlidersHorizontal } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, RADII, SPACING } from '../constants/theme';

export type AppTab = 'scan' | 'history' | 'settings';

interface BottomTabBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  historyCount: number;
}

const TABS: Array<{
  key: AppTab;
  label: string;
  renderIcon: (color: string, size: number) => React.ReactNode;
}> = [
  {
    key: 'scan',
    label: 'Scan',
    renderIcon: (color, size) => <Camera color={color} size={size} strokeWidth={2.2} />,
  },
  {
    key: 'history',
    label: 'History',
    renderIcon: (color, size) => <Clock color={color} size={size} strokeWidth={2.2} />,
  },
  {
    key: 'settings',
    label: 'Settings',
    renderIcon: (color, size) => (
      <SlidersHorizontal color={color} size={size} strokeWidth={2.2} />
    ),
  },
];

export function BottomTabBar({
  activeTab,
  onSelectTab,
  historyCount,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: Math.max(insets.bottom, SPACING.sm) },
      ]}
    >
      {TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        const iconColor = isActive ? COLORS.accent : COLORS.textMuted;

        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => onSelectTab(tab.key)}
            style={({ pressed }) => [
              styles.tabItem,
              pressed && styles.tabPressed,
            ]}
          >
            <View
              style={[styles.iconWrap, isActive && styles.iconWrapActive]}
            >
              {tab.renderIcon(iconColor, 20)}
              {tab.key === 'history' && historyCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {historyCount > 99 ? '99+' : historyCount}
                  </Text>
                </View>
              )}
            </View>
            <Text
              style={[styles.label, isActive && styles.labelActive]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
    paddingTop: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  tabPressed: {
    opacity: 0.72,
  },
  iconWrap: {
    position: 'relative',
    paddingHorizontal: 18,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  iconWrapActive: {
    backgroundColor: COLORS.accentSoft,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    letterSpacing: 0.2,
  },
  labelActive: {
    color: COLORS.accent,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: 6,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.white,
  },
});
