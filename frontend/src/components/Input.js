import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography, layout, iconSizes } from '../theme';

export default function Input({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  helperText,
  isPassword = false,
  keyboardType = 'default',
  autoCapitalize = 'none',
  editable = true,
  leftIcon = null,
  multiline = false,
  numberOfLines = 1,
  style,
  inputStyle,
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const hasError = Boolean(error);

  const isNumericOnly = keyboardType === 'numeric' || keyboardType === 'number-pad';
  const isPhonePad = keyboardType === 'phone-pad';

  const handleTextChange = (text) => {
    if (!onChangeText) return;
    if (isNumericOnly) {
      onChangeText(String(text || '').replace(/[^0-9]/g, ''));
      return;
    }
    if (isPhonePad) {
      let cleaned = String(text || '').replace(/[^0-9+\-\s]/g, '');
      if (cleaned.includes('+')) {
        const startsPlus = cleaned.startsWith('+');
        cleaned = cleaned.replace(/\+/g, '');
        if (startsPlus) cleaned = '+' + cleaned;
      }
      onChangeText(cleaned.slice(0, 20));
      return;
    }
    onChangeText(text);
  };

  const handleKeyPress = (e) => {
    if (Platform.OS !== 'web') return;
    const key = e?.nativeEvent?.key;
    if (!key || key.length !== 1 || e?.nativeEvent?.ctrlKey || e?.nativeEvent?.metaKey) return;
    if (isNumericOnly && !/^\d$/.test(key)) {
      e.preventDefault?.();
    } else if (isPhonePad && !/^[0-9+\-\s]$/.test(key)) {
      e.preventDefault?.();
    }
  };

  return (
    <View style={[styles.container, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.inputWrapper,
          multiline ? styles.multilineWrapper : styles.singlelineWrapper,
          isFocused ? styles.inputFocused : null,
          hasError ? styles.inputError : null,
          !editable ? styles.inputDisabled : null,
        ]}
      >
        {leftIcon ? <View style={styles.leftIconContainer}>{leftIcon}</View> : null}
        <TextInput
          style={[
            styles.input,
            multiline ? styles.multilineInput : null,
            inputStyle,
          ]}
          value={value}
          onChangeText={handleTextChange}
          onKeyPress={handleKeyPress}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          secureTextEntry={isPassword && !showPassword}
          keyboardType={keyboardType}
          inputMode={isNumericOnly ? 'numeric' : isPhonePad ? 'tel' : undefined}
          autoCapitalize={autoCapitalize}
          editable={editable}
          multiline={multiline}
          numberOfLines={numberOfLines}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />
        {isPassword ? (
          <TouchableOpacity
            style={styles.rightIconButton}
            onPress={() => setShowPassword(!showPassword)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={iconSizes.md}
              color={colors.muted}
            />
          </TouchableOpacity>
        ) : null}
      </View>
      {hasError ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.base,
  },
  label: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  singlelineWrapper: {
    height: layout.inputHeight,
  },
  multilineWrapper: {
    minHeight: layout.inputHeight * 2,
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
  },
  inputFocused: {
    borderColor: colors.borderFocus,
    backgroundColor: colors.white,
  },
  inputError: {
    borderColor: colors.danger,
    backgroundColor: colors.surface,
  },
  inputDisabled: {
    opacity: 0.7,
    backgroundColor: colors.borderLight,
  },
  leftIconContainer: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: typography.size.base,
    paddingVertical: 0,
    ...Platform.select({
      web: {
        outlineStyle: 'none',
        outlineWidth: 0,
      },
      default: {},
    }),
  },
  multilineInput: {
    textAlignVertical: 'top',
  },
  rightIconButton: {
    padding: spacing.xs,
    marginLeft: spacing.xs,
  },
  errorText: {
    fontSize: typography.size.xs,
    color: colors.danger,
    marginTop: spacing.xxs,
  },
  helperText: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: spacing.xxs,
  },
});

