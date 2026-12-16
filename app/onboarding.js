import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { HapticPressable } from "../src/components/HapticPressable.js";
import { Button, Field } from "../src/components/ui.js";
import { isValidName, maskName } from "@shared/domain/masks.js";
import { useAppState } from "../src/state/AppState.js";
import { useStyles, useTheme } from "../src/theme.js";

const GOALS = [
  ["hipertrofia", "Hipertrofia", "Ganhar massa muscular"],
  ["forca", "Força", "Levantar mais carga"],
  ["emagrecimento", "Emagrecimento", "Perder gordura com treino"],
  ["definicao", "Definição", "Manter músculo e secar"]
];
const LEVELS = [
  ["iniciante", "Iniciante", "Até 6 meses de academia"],
  ["intermediario", "Intermediário", "Já treina com consistência"],
  ["avancado", "Avançado", "Anos de treino e cargas altas"]
];
const GENDERS = [
  ["homem", "Homem", "Ilustrações com corpo masculino"],
  ["mulher", "Mulher", "Ilustrações com corpo feminino"]
];
const DAYS = [
  [3, "3 dias", "Um bom começo"],
  [4, "4 dias", "Equilíbrio entre treino e descanso"],
  [5, "5 dias", "Mais volume na semana"],
  [6, "6 dias", "Cada grupo duas vezes na semana"]
];

export default function Onboarding() {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  const { state, refresh } = useAppState();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(state.profile.name || "");
  const [gender, setGender] = useState(state.profile.gender === "male" ? "homem" : state.profile.gender === "female" ? "mulher" : (state.profile.gender || ""));
  const [goal, setGoal] = useState("hipertrofia");
  const [level, setLevel] = useState("intermediario");
  const [days, setDays] = useState(4);

  function finish() {
    const cleanName = name.trim();
    state.profile.name = cleanName;
    state.profile.gender = gender;
    state.profile.goal = goal;
    state.profile.level = level;
    state.profile.days = days;
    state.member.name = cleanName;
    refresh();
    router.replace("/ai");
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.header}>
        <HapticPressable
          style={[styles.back, !step && styles.backOff]}
          disabled={!step}
          onPress={() => setStep(step - 1)}
          accessibilityLabel="Voltar"
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </HapticPressable>
        <View style={styles.track} accessibilityLabel={"Passo " + (step + 1) + " de 5"}>
          <View style={[styles.trackFill, { width: ((step + 1) / 5) * 100 + "%" }]} />
        </View>
        <View style={styles.back} />
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.mid} keyboardShouldPersistTaps="handled">
        {step === 0 ? (
          <>
            <Text style={styles.question}>Como podemos te chamar?</Text>
            <Field label="Nome" value={name} onChangeText={(v) => setName(maskName(v))} autoCapitalize="words" />
          </>
        ) : null}
        {step === 1 ? (
          <>
            <Text style={styles.question}>Qual é o seu sexo?</Text>
            {GENDERS.map(([v, t, d]) => (
              <Choice key={v} title={t} desc={d} on={gender === v} onPress={() => setGender(v)} />
            ))}
          </>
        ) : null}
        {step === 2 ? (
          <>
            <Text style={styles.question}>Qual é o seu objetivo?</Text>
            {GOALS.map(([v, t, d]) => (
              <Choice key={v} title={t} desc={d} on={goal === v} onPress={() => setGoal(v)} />
            ))}
          </>
        ) : null}
        {step === 3 ? (
          <>
            <Text style={styles.question}>Qual é o seu nível?</Text>
            {LEVELS.map(([v, t, d]) => (
              <Choice key={v} title={t} desc={d} on={level === v} onPress={() => setLevel(v)} />
            ))}
          </>
        ) : null}
        {step === 4 ? (
          <>
            <Text style={styles.question}>Quantos dias por semana?</Text>
            {DAYS.map(([v, t, d]) => (
              <Choice key={v} title={t} desc={d} on={days === v} onPress={() => setDays(v)} />
            ))}
          </>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        {step === 4 ? <Text style={styles.note}>O plano é montado com IA a partir destas respostas. Você pode mudar tudo depois.</Text> : null}
        <Button
          label={step === 4 ? "Montar meu plano" : "Continuar"}
          disabled={(step === 0 && !isValidName(name)) || (step === 1 && !gender)}
          onPress={() => (step < 4 ? setStep(step + 1) : finish())}
        />
      </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Choice({ title, desc, on, onPress }) {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.choice, on && styles.choiceOn]}>
      <Text style={styles.choiceT}>{title}</Text>
      <Text style={styles.choiceD}>{desc}</Text>
    </Pressable>
  );
}

function styleFactory(c) {
  return {
  safe: { flex: 1, backgroundColor: c.bg, paddingHorizontal: 20 },
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8 },
  back: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  backOff: { opacity: 0 },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: c.surface3, overflow: "hidden" },
  trackFill: { height: 4, borderRadius: 2, backgroundColor: c.accent },
  note: { color: c.muted, fontSize: 13, lineHeight: 18, textAlign: "center", marginBottom: 4 },
  mid: { paddingTop: 28, paddingBottom: 24 },
  question: {
    color: c.text,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.4,
    marginBottom: 24,
    lineHeight: 34
  },
  footer: { paddingBottom: 8 },
  choice: { backgroundColor: c.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: "transparent", marginBottom: 10 },
  choiceOn: { borderColor: c.red, backgroundColor: c.redSoft },
  choiceT: { color: c.text, fontWeight: "600", fontSize: 17 },
  choiceD: { color: c.muted, marginTop: 4 }
};
}
