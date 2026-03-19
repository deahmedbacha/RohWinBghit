import React, { memo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { colors }  from '../../theme/colors';
import { radius }  from '../../theme/radius';
import { fontFamilies, fontWeights } from '../../theme/typography';

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
export interface NavTab {
  key: string;
  label: string;
  icon: React.ReactNode;
  badge?: number; // notification count
}

export interface BottomNavProps {
  tabs: NavTab[];
  activeKey: string;
  onTabPress: (key: string) => void;
}

// ─────────────────────────────────────────────────────────────
// BottomNav — mirrors .nav-bar + .nav-tab from design-system.html
// ─────────────────────────────────────────────────────────────
const BottomNav = memo(({ tabs, activeKey, onTabPress }: BottomNavProps) => {
  return (
    <View style={styles.navBar}>
      {tabs.map((tab) => {
        const isActive = tab.key === activeKey;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tab}
            onPress={() => onTabPress(tab.key)}
            activeOpacity={0.75}
          >
            {/* Icon container */}
            <View style={[styles.iconWrap, isActive && styles.iconWrapActive]}>
              {tab.icon}
              {/* Badge */}
              {tab.badge != null && tab.badge > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {tab.badge > 9 ? '9+' : tab.badge}
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
});

BottomNav.displayName = 'BottomNav';

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  navBar: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.n200,
    paddingBottom: 8,
    paddingTop: 6,
    paddingHorizontal: 4,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconWrap: {
    width: 44,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    position: 'relative',
  },
  iconWrapActive: {
    backgroundColor: colors.primaryPale,
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: radius.full,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: colors.white,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: fontWeights.bold,
    color: colors.white,
    fontFamily: fontFamilies.primary,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: fontWeights.medium,
    color: colors.n400,
    fontFamily: fontFamilies.primary,
    marginTop: 2,
  },
  tabLabelActive: {
    color: colors.primary,
    fontWeight: fontWeights.bold,
  },
});

export default BottomNav;
