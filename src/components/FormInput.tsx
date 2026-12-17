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
          ? '#FD1100'
          : focused
          ? theme.primaryColour
          : theme.borderSubtle01Color;
        const borderWidth = error || focused ? 2 : 1;

        return (
          <View style={[styles.container, containerStyle]}>
            {label ? (
              <View style={styles.labelRow}>
                <CustomText
                  variant="Small"
                  weight="Medium"
                  color={theme.tertiaryTextColor}>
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
              style={[
                styles.inputWrap,
                {
                  borderColor,
                  borderWidth,
                  backgroundColor: theme.primaryBackgroundDefaultColor,
                  minHeight: multiline ? 96 : 48,
                  alignItems: multiline ? 'flex-start' : 'center',
                },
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
                  {
                    color: theme.primaryTextColor,
                    textAlignVertical: multiline ? 'top' : 'center',
                    paddingTop: multiline ? 12 : 0,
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
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    borderRadius: 6,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    paddingVertical: 10,
  },
  eyeBtn: {
    paddingLeft: 8,
    justifyContent: 'center',
  },
  errorText: {
    marginTop: 4,
  },
});
