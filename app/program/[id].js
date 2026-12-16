import React from "react";
import { Alert, Text } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { api, unwrap } from "@shared/api/client.js";
import { SessionService } from "@shared/services/account/SessionService.js";
import { Button, Cell, Group, Screen, Section, TopBar } from "../../src/components/ui.js";
import { useAppState } from "../../src/state/AppState.js";
import { useStartWorkout } from "../../src/session/useStartWorkout.js";
import { D, exerciseOf } from "../../src/catalog.js";
import { useTheme } from "../../src/theme.js";

export default function Program() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams();
  const { state, refresh } = useAppState();
  const startWorkout = useStartWorkout();
  const p = D.programs.find((x) => x.id === id);
  if (!p) return <Screen><TopBar title="Programa" back /><Text style={{ color: colors.muted }}>Não encontrado.</Text></Screen>;

  function choosePlan() {
    const hasPlan = state.plan && (state.plan.split || []).some((d) => (d.items || []).length);
    if (!hasPlan) {
      applyPlan();
      return;
    }
    Alert.alert("Trocar de plano?", "\"" + p.name + "\" substitui o seu plano atual. O histórico de treinos continua salvo.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Trocar", onPress: applyPlan }
    ]);
  }

  function applyPlan() {
    state.plan = JSON.parse(JSON.stringify(p));
    state.planDay = 0;
    refresh();
    if (SessionService.hasToken()) {
      api.plans.generate({
        name: p.name,
        source: "program",
        programId: p.id,
        goal: state.profile.goal,
        level: state.profile.level,
        daysPerWeek: state.profile.days
      }).then((json) => {
        const mapped = SessionService.mapPlan(unwrap(json));
        if (mapped) { state.plan = mapped; refresh(); }
      }).catch(() => {});
    }
    router.replace("/(tabs)/home");
  }

  return (
    <Screen>
      <TopBar title={p.name} back />
      <Text style={{ color: colors.muted, fontSize: 16, lineHeight: 23 }}>{p.blurb}</Text>
      <Button label="Usar como meu plano" onPress={choosePlan} style={{ marginTop: 20 }} />
      <Section>{p.split.length} dias de treino</Section>
      <Group>
        {p.split.map((d, i) => (
          <Cell
            key={d.name + i}
            last={i === p.split.length - 1}
            title={d.name}
            subtitle={d.items.map((it) => (exerciseOf(it.id) && exerciseOf(it.id).name) || it.id).join(", ")}
            onPress={() => Alert.alert(d.name, "Quer treinar este dia agora, sem trocar o seu plano?", [
              { text: "Cancelar", style: "cancel" },
              { text: "Treinar agora", onPress: () => startWorkout(d.name, d.items, { sourceType: "plan_day", sourceId: p.id }) }
            ])}
          />
        ))}
      </Group>
    </Screen>
  );
}
