import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { CheckCheck } from 'lucide-react-native';
import { colors, spacing, radius, typography, fontFamilies, fontWeights } from '../../constants/theme';
import { Typography } from '../common/Typography';
import { format } from 'date-fns';

export interface MessageBubbleProps {
  text: string;
  isMine: boolean;
  timestamp: string | Date;
  status?: 'sent' | 'delivered' | 'read';
  style?: StyleProp<ViewStyle>;
}

export const MessageBubble = ({ text, isMine, timestamp, status, style }: MessageBubbleProps) => {
  return (
    <View style={[styles.wrapper, isMine ? styles.wrapperMine : styles.wrapperOther, style]}>
      <View style={[
        styles.bubble,
        isMine ? styles.bubbleMine : styles.bubbleOther
      ]}>
        <Typography style={[
          styles.text,
          isMine ? styles.textMine : styles.textOther
        ]}>
          {text}
        </Typography>
        <View style={styles.footer}>
          <Typography style={[
            styles.time,
            isMine ? styles.timeMine : styles.timeOther
          ]}>
            {format(new Date(timestamp), 'HH:mm')}
          </Typography>
          {isMine && status === 'read' && (
            <View style={styles.readTicks} accessibilityLabel="Lu">
              <CheckCheck size={14} color={colors.primaryLight} />
            </View>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    marginBottom: spacing.sp3,
    paddingHorizontal: spacing.sp4,
  },
  wrapperMine: {
    justifyContent: 'flex-end',
  },
  wrapperOther: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: spacing.sp4,
    paddingVertical: spacing.sp3,
  },
  bubbleMine: {
    backgroundColor: colors.primary,
    borderTopLeftRadius: radius.xl,
    borderBottomLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderBottomRightRadius: radius.xs,
  },
  bubbleOther: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderBottomLeftRadius: radius.xs,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  text: {
    fontFamily: fontFamilies.primary,
    fontSize: typography.body.fontSize,
    fontWeight: fontWeights.medium,
  },
  textMine: {
    color: colors.white,
  },
  textOther: {
    color: colors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  time: {
    fontFamily: fontFamilies.primary,
    fontSize: 10,
    fontWeight: fontWeights.bold,
  },
  timeMine: {
    color: 'rgba(255,255,255,0.7)',
  },
  timeOther: {
    color: colors.textSecondary,
  },
  readTicks: {
    marginLeft: 4,
  }
});

export default MessageBubble;
