/**
 * Splash screen Blume: bunga asli dari frame Splash Figma.
 *
 * @format
 */

import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/constants';

export const SplashScreen: React.FC = () => (
  <View style={styles.container}>
    <Image
      source={require('../../../assets/brand/blume-flower.png')}
      style={styles.logo}
      resizeMode="contain"
      accessibilityLabel="Logo Blume"
      testID="splash-logo"
    />
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.launchBackground,
  },
  logo: {
    width: 250,
    height: 250,
  },
});
