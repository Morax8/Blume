/**
 * Text input reusabel dengan label & pesan error.
 *
 * @format
 */

import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';

interface InputProps extends TextInputProps {
  /** Label di atas input (opsional). */
  label?: string;
  /** Pesan error di bawah input; menandai border merah bila ada. */
  error?: string;
  containerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<TextStyle>;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  containerStyle,
  style,
  secureTextEntry,
  ...rest
}) => {
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.inputWrap}>
        <TextInput
          style={[
            styles.input,
            secureTextEntry ? styles.inputWithToggle : null,
            error ? styles.inputError : null,
            style,
          ]}
          placeholderTextColor={Colors.textPlaceholder}
          secureTextEntry={secureTextEntry ? hidden : false}
          {...rest}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden(prev => !prev)}
            hitSlop={8}
            style={styles.eyeButton}
            accessibilityRole="button"
            accessibilityLabel={
              hidden ? 'Tampilkan password' : 'Sembunyikan password'
            }>
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={22}
              color={Colors.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  label: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
    marginBottom: Spacing.xs + 2,
  },
  inputWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  input: {
    // Figma: fill off-white, border rose, pill radius 50.
    height: 50,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: 50,
    backgroundColor: Colors.card,
    paddingHorizontal: 15,
    fontSize: 18,
    fontFamily: FontFamily.regular,
    color: Colors.text,
  },
  inputWithToggle: {
    paddingRight: 48,
  },
  eyeButton: {
    position: 'absolute',
    right: 14,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorLight,
  },
  errorText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    marginTop: Spacing.xs + 2,
  },
});
