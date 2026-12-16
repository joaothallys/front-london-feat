import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { SessionService } from "@shared/services/account/SessionService.js";
import { Button } from "../src/components/ui.js";
import { useAppState } from "../src/state/AppState.js";
import { LogoMark } from "../src/components/Logo.js";
import { useStyles } from "../src/theme.js";

export default function Splash() {
  const styles = useStyles(styleFactory);
  const { state } = useAppState();
  const signedIn = !!state.session && SessionService.hasToken();
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, [opacity]);

  if (signedIn) return <Redirect href={state.onboardingDone ? "/(tabs)/home" : "/onboarding"} />;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.center}>
        <Animated.View style={[styles.logo, { opacity }]}>
          <LogoMark width={132} />
        </Animated.View>
        <Text style={styles.h1}>LumenFit</Text>
        <Text style={styles.p}>Seu plano, suas cargas e sua evolução em um só lugar. Gratuito, sem assinatura.</Text>
      </View>
      <Button
        label="Começar"
        onPress={() => router.push("/login")}
      />
    </SafeAreaView>
  );
}

function styleFactory(c) {
  return {
  safe: { flex: 1, backgroundColor: c.bg, padding: 24, justifyContent: "space-between" },
  center: { alignItems: "center", flex: 1, justifyContent: "center" },
  logo: { marginBottom: 28 },
  h1: { color: c.text, fontSize: 34, fontWeight: "700", textAlign: "center", lineHeight: 44 },
  p: { color: c.muted, textAlign: "center", marginTop: 10, fontSize: 17, lineHeight: 24, maxWidth: 300 }
};
}
