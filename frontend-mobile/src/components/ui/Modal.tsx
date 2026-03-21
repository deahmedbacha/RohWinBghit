import React, { useMemo } from 'react';
import { View, StyleSheet, Modal as RNModal, TouchableOpacity, Platform } from 'react-native';
import { radius, spacing, shadows, typography, fontFamilies, fontWeights } from '../../constants/theme';
import { Typography } from '../common/Typography';
import BlurBox from '../common/BlurBox';
import { X } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';

export interface ModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  variant?: 'bottomSheet' | 'dialog';
}

export const Modal = ({
  visible,
  onClose,
  title,
  children,
  variant = 'bottomSheet',
}: ModalProps) => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const isBottomSheet = variant === 'bottomSheet';

  return (
    <RNModal
      visible={visible}
      transparent
      animationType={isBottomSheet ? 'slide' : 'fade'}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <BlurBox intensity={20} style={StyleSheet.absoluteFill} tint={isDark ? "dark" : "light"} />
        
        <View style={[
          styles.contentContainer,
          isBottomSheet ? styles.bottomSheet : styles.dialog
        ]}>
          {(title || onClose) && (
            <View style={styles.header}>
              {title ? (
                <Typography variant="h3" style={styles.title}>{title}</Typography>
              ) : <View />}
              
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <X size={20} color={colors.textTertiary} />
              </TouchableOpacity>
            </View>
          )}

          {children}
        </View>
      </View>
    </RNModal>
  );
};

const makeStyles = (colors: any, isDark: boolean) => StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  contentContainer: {
    backgroundColor: colors.surface,
    ...(shadows.xl as any),
  },
  bottomSheet: {
    borderTopLeftRadius: radius.modal,
    borderTopRightRadius: radius.modal,
    padding: spacing.sp6,
    paddingBottom: Platform.OS === 'ios' ? spacing.sp10 : spacing.sp6,
    maxHeight: '90%',
  },
  dialog: {
    borderRadius: radius.modal,
    margin: spacing.sp6,
    padding: spacing.sp6,
    marginBottom: 'auto',
    marginTop: 'auto',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sp5,
  },
  title: {
    fontWeight: fontWeights.extraBold,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    backgroundColor: isDark ? colors.surfaceElevated : colors.lightGray,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default Modal;
