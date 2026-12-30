import React, { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import {
  Control,
  Controller,
  FieldValues,
  Path,
} from 'react-hook-form';
import { Eye, EyeOff } from 'lucide-react-native';
import { useTheme } from '../store/hooks';
import { BorderRadius, BorderWidth, ControlHeight, Spacing } from '../theme/tokens';
import { FONT_FAMILY } from '../theme/typography';
import { CustomText } from './CustomText';

interface FormInputProps<T extends FieldValues>
  extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  control: Control<T>;
  name: Path<T>;
  label?: string;
  required?: boolean;
  isPassword?: boolean;
  containerStyle?: ViewStyle;
  rightElement?: React.ReactNode;
}

export function FormInput<T extends FieldValues>({
  control,
  name,
  label,
  required = false,
  isPassword = false,
  containerStyle,
  rightElement,
  multiline,
  style,
  ...rest
}: FormInputProps<T>) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(isPassword);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => {
        const borderColor = error
          ? theme.textErrorColor
          : focused
          ? theme.primaryColour
          : theme.borderSubtle01Color;

        return (
          <View style={[styles.container, containerStyle]}>
            {label ? (
              <View style={styles.labelRow}>
                <CustomText
                  variant="Small"
                  weight="Medium"
                  color={theme.secondaryTextColor}>
                  {label}
                </CustomText>
                {required ? (
                  <CustomText
                    variant="Small"
                    weight="Medium"
                    color={theme.textErrorColor}>
                    {' *'}
                  </CustomText>
                ) : null}
              </View>
            ) : null}

            <View
              collapsable={false}
              style={[
                styles.inputWrap,
                {
                  borderColor,
                  borderWidth: BorderWidth.default,
                  backgroundColor: theme.primaryBackgroundDefaultColor,
                  minHeight: multiline ? 96 : ControlHeight.inputTouch,
                  alignItems: multiline ? 'flex-start' : 'center',
                },
                focused && !error
                  ? {
                      shadowColor: theme.primaryColour,
                      shadowOffset: { width: 0, height: 0 },
                      shadowOpacity: 0.2,
                      shadowRadius: 3,
                    }
                  : null,
                error
                  ? {
                      shadowColor: theme.textErrorColor,
                      shadowOffset: { width: 0, height: 0 },
                      shadowOpacity: 0.2,
                      shadowRadius: 3,
                    }
                  : null,
              ]}>
              <TextInput
                value={value != null ? String(value) : ''}
                onChangeText={onChange}
                onFocus={() => setFocused(true)}
                onBlur={() => {
                  setFocused(false);
                  onBlur();
                }}
                secureTextEntry={hidden}
                placeholderTextColor={theme.placeholderTextColor}
                multiline={multiline}
                style={[
                  styles.input,
                  multiline ? styles.inputMultiline : styles.inputSingleLine,
                  {
                    color: theme.primaryTextColor,
                  },
                  style,
                ]}
                {...rest}
              />
              {isPassword ? (
                <TouchableOpacity
                  onPress={() => setHidden(prev => !prev)}
                  style={styles.eyeBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  {hidden ? (
                    <EyeOff size={18} color={theme.placeholderTextColor} />
                  ) : (
                    <Eye size={18} color={theme.placeholderTextColor} />
                  )}
                </TouchableOpacity>
              ) : (
                rightElement
              )}
            </View>

            {error?.message ? (
              <CustomText
                variant="XSmall"
                color={theme.textErrorColor}
                style={styles.errorText}>
                {error.message}
              </CustomText>
            ) : null}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing[3.5],
  },
  labelRow: {
    flexDirection: 'row',
    marginBottom: Spacing[1.5],
  },
  inputWrap: {
    flexDirection: 'row',
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing[3],
  },
  input: {
    flex: 1,
    fontFamily: FONT_FAMILY,
    fontSize: 13, // matches timely-fronted Input text-body-xs-regular
    fontWeight: '400',
    includeFontPadding: false,
  },
  inputSingleLine: {
    alignSelf: 'stretch',
    paddingTop: 0,
    paddingBottom: 0,
    textAlignVertical: 'center',
  },
  inputMultiline: {
    minHeight: 94,
    paddingTop: 12,
    paddingBottom: 12,
    textAlignVertical: 'top',
  },
  eyeBtn: {
    paddingLeft: Spacing[2],
    justifyContent: 'center',
  },
  errorText: {
    marginTop: Spacing[1],
  },
});
