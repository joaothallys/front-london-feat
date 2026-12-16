import React, { useState } from "react";
import { Text, View } from "react-native";
import { Button, Chip, Screen, Section, Segmented, TopBar } from "../src/components/ui.js";
import { useStartWorkout } from "../src/session/useStartWorkout.js";
import { D } from "../src/catalog.js";
import { useTheme } from "../src/theme.js";

export default function Fast() {
  const { colors } = useTheme();
  const startWorkout = useStartWorkout();
  const [sel, setSel] = useState([]);
  const [dur, setDur] = useState(30);

  function tog(id) {
    if (sel.indexOf(id) >= 0) setSel(sel.filter((x) => x !== id));
    else if (sel.length < 2) setSel([...sel, id]);
    else setSel([id]);
  }

  function go() {
    const mus = sel;
    if (!mus.length) return;
    const n = dur <= 20 ? 4 : dur <= 30 ? 5 : 6;
    // Divide as vagas entre os grupos; antes o primeiro grupo ocupava todas.
    const per = Math.ceil(n / mus.length);
    const chosen = mus.flatMap((m) => D.exercises.filter((e) => e.muscle === m).slice(0, per)).slice(0, n);
    const names = mus.map((id) => (D.muscles.find((m) => m.id === id) || {}).label || id);
    const items = chosen.map((e) => ({
      id: e.id, sets: 3, reps: e.reps, kg: e.kg, rest: 45
    }));
    startWorkout(names.join(" e "), items, { sourceType: "fast" });
  }

  return (
    <Screen>
      <TopBar title="Treino rápido" back />
      <Text style={{ color: colors.muted, fontSize: 15, lineHeight: 21 }}>Escolha até dois grupos e quanto tempo você tem.</Text>
      <Section>Grupos musculares</Section>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {D.muscles.map((m) => (
          <Chip key={m.id} label={m.label} on={sel.indexOf(m.id) >= 0} onPress={() => tog(m.id)} />
        ))}
      </View>
      <Section>Duração</Section>
      <Segmented
        options={[[20, "20 min"], [30, "30 min"], [45, "45 min"]]}
        value={dur}
        onChange={setDur}
      />
      <Button label={sel.length ? "Começar treino" : "Escolha um grupo"} disabled={!sel.length} onPress={go} />
    </Screen>
  );
}
