import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SessionService } from "@shared/services/account/SessionService.js";
import { Button, Screen } from "../src/components/ui.js";
import { useAppState } from "../src/state/AppState.js";
import { useStyles, useTheme } from "../src/theme.js";

let pendingGenerate = null;

function onboardFrom(state) {
  return {
    name: state.profile.name,
    gender: state.profile.gender,
    goal: state.profile.goal,
    level: state.profile.level,
    days: state.profile.days
  };
}

async function runGenerate(state, retry) {
  const onboard = onboardFrom(state);
  if (!SessionService.hasToken()) {
    SessionService.applyLocalPlan(state, onboard);
    return { ok: true, local: true };
  }
  try {
    if (retry) await SessionService.generateIaPlan(state, onboard);
    else await SessionService.finishOnboarding(state, onboard);
    return { ok: true };
  } catch (err) {
    if (err && err.status === 401 && !SessionService.hasToken()) throw err;
    SessionService.applyLocalPlan(state, onboard);
    return { ok: false };
  }
}

export default function Ai() {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  const { state, refresh } = useAppState();
  const [phase, setPhase] = useState("loading");
  const [hint, setHint] = useState("Escolhendo os exercícios para o seu objetivo.");

  function goHome() {
    refresh();
    router.replace("/(tabs)/home");
  }

  async function startGenerate(retry) {
    setPhase("loading");
    setHint(retry ? "Tentando de novo." : "Escolhendo os exercícios para o seu objetivo.");
    if (!pendingGenerate) pendingGenerate = runGenerate(state, retry).finally(() => { pendingGenerate = null; });
    try {
      const result = await pendingGenerate;
      if (result.ok) {
        goHome();
        return;
      }
      refresh();
      setPhase("fail");
    } catch (err) {
      refresh();
      router.replace("/login");
    }
  }

  useEffect(() => {
    if (state.onboardingDone && state.plan && state.plan.split && state.plan.split.length && state.plan.id && !state.plan.iaFailed) {
      router.replace("/(tabs)/home");
      return undefined;
    }
    startGenerate(false);
    const failHint = setTimeout(() => {
      setHint("Está demorando um pouco mais que o normal.");
    }, 20000);
    return () => clearTimeout(failHint);
  }, []);

  if (phase === "fail") {
    return (
      <Screen noNav>
        <View style={styles.box}>
          <Text style={styles.h}>Não deu para personalizar agora</Text>
          <Text style={styles.p}>
            Separamos um plano pronto para o seu objetivo. Você pode começar por ele e personalizar depois.
          </Text>
          <Button label="Usar o plano pronto" onPress={goHome} />
          <Button ghost label="Tentar personalizar de novo" onPress={() => startGenerate(true)} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen noNav>
      <ActivityIndicator color={colors.red} style={{ marginTop: 80 }} />
      <Text style={styles.h}>Montando seu plano</Text>
      <Text style={styles.p}>{hint}</Text>
    </Screen>
  );
}

function styleFactory(c) {
  return {
  box: { marginTop: 64 },
  h: { color: c.text, fontSize: 22, fontWeight: "700", textAlign: "center", marginTop: 16 },
  p: { color: c.muted, textAlign: "center", marginTop: 8, marginBottom: 20, paddingHorizontal: 24, lineHeight: 20 }
};
}
