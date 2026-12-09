/**
 * Onboarding Start 4 dari Figma. Start 1-3 sengaja tidak dipakai.
 * Skip dan Get Started sama-sama menyelesaikan onboarding dan menuju Login.
 *
 * @format
 */

import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/common/Button';
import {
  BorderRadius,
  Colors,
  FontFamily,
  FontSize,
} from '../../utils/constants';

interface OnboardingScreenProps {
  onFinish: () => void | Promise<void>;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onFinish }) => {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <Pressable
        onPress={onFinish}
        style={[styles.skip, { top: insets.top + 15 }]}
        accessibilityRole="button"
        accessibilityLabel="Lewati onboarding"
        testID="onboarding-skip">
        <Text style={styles.skipText}>Skip</Text>
      </Pressable>

      <Text style={[styles.headline, { marginTop: Math.max(80, height * 0.14) }]}>
        Begin your treatment with Blume.
      </Text>

      <Image
        source={require('../../../assets/onboarding/blume-wordmark.png')}
        style={[styles.wordmark, { marginTop: Math.max(48, height * 0.09) }]}
        resizeMode="contain"
        accessibilityLabel="Blume"
        testID="onboarding-wordmark"
      />

      <View style={[styles.bottom, { marginBottom: Math.max(32, height * 0.17) }]}>
        <View style={styles.dots} accessibilityLabel="Halaman 4 dari 4">
          {[0, 1, 2, 3].map((dot) => (
            <View
              key={dot}
              style={[styles.dot, dot === 3 ? styles.dotActive : styles.dotInactive]}
            />
          ))}
        </View>
        <Button
          title="Get Started →"
          size="large"
          onPress={onFinish}
          style={styles.cta}
          textStyle={styles.ctaText}
          accessibilityLabel="Get Started"
          testID="onboarding-get-started"
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.launchBackground,
  },
  skip: {
    position: 'absolute',
    right: 20,
    zIndex: 1,
    minWidth: 52,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    color: Colors.launchSkip,
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.xl,
  },
  headline: {
    width: 302,
    maxWidth: '82%',
    alignSelf: 'center',
    color: Colors.launchText,
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xl,
    lineHeight: 32,
    textAlign: 'center',
  },
  wordmark: {
    width: '82.5%',
    height: 280,
    alignSelf: 'center',
  },
  bottom: {
    width: '82.5%',
    alignSelf: 'center',
    marginTop: 'auto',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 10,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: BorderRadius.pill,
  },
  dotActive: {
    backgroundColor: Colors.launchDotActive,
  },
  dotInactive: {
    backgroundColor: Colors.launchDotInactive,
  },
  cta: {
    width: '100%',
    backgroundColor: Colors.launchButton,
  },
  ctaText: {
    color: Colors.launchText,
  },
});
