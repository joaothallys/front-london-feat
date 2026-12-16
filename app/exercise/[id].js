import React, { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { ChestLibraryService } from "@shared/services/exercises/ChestLibraryService.js";
import { ensure } from "@shared/services/exercises/LondonExercise.js";
import { fetchExerciseMedia, pickDetailUrl } from "@shared/services/media/LondonMediaService.js";
import { FavoriteService } from "@shared/services/favorites/FavoriteService.js";
import Ionicons from "@expo/vector-icons/Ionicons";
import { HapticPressable } from "../../src/components/HapticPressable.js";
import { Button, Cell, Group, Screen, Section, Segmented, TopBar } from "../../src/components/ui.js";
import { useStartWorkout } from "../../src/session/useStartWorkout.js";
import { useAppState } from "../../src/state/AppState.js";
import { addExercisesToDay } from "../../src/plan.js";
import { exerciseOf, mediaUrl } from "../../src/catalog.js";
import { useStyles, useTheme } from "../../src/theme.js";

export default function ExerciseDetail() {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  const { id } = useLocalSearchParams();
  const { state, refresh } = useAppState();
  const startWorkout = useStartWorkout();
  const [tab, setTab] = useState("instructions");
  const [view, setView] = useState(() => exerciseOf(id));
  const [uri, setUri] = useState(() => mediaUrl(exerciseOf(id)));
  const catalog = ChestLibraryService.get(id);

  useEffect(() => {
    let live = true;
    const gender = state.profile && state.profile.gender;
    ensure(id, gender).then((next) => {
      if (!live || !next) return;
      setView(next);
      const fallback = mediaUrl(next, { preferGif: true });
      const q = next.originalName || next.sourceName || "";
      if (!q) {
        setUri(fallback);
        return;
      }
      fetchExerciseMedia(q, gender).then((media) => {
        if (!live) return;
        setUri(pickDetailUrl(media, fallback));
      });
    });
    return () => { live = false; };
  }, [id]);

  if (!catalog && !view) {
    return <Screen><TopBar title="Exercício" back /><Text style={{ color: colors.muted }}>Não encontrado.</Text></Screen>;
  }
  const name = (view && view.name) || (catalog && catalog.displayName) || String(id);
  const ownSteps = ((catalog && catalog.instructions) || []).map((s) => s.text || s);
  const steps = ownSteps.length ? ownSteps : (view && view.steps) || [];
  const tips = (catalog && catalog.importantTips) || [];
  const startPos = (catalog && catalog.startingPosition) || (view && view.startingPosition) || "";
  const errors = (catalog && catalog.commonErrors) || (view && view.commonErrors) || [];
  const description = (catalog && catalog.description) || (view && view.description) || "";
  const equipment = (catalog && catalog.equipment) || (view && view.equipment) || "";
  const typeRaw = (catalog && catalog.exerciseType) || (view && view.exerciseType) || "";
  const hasGuide = !!(description || startPos || steps.length || errors.length || tips.length);
  const type = { isolamento: "Isolamento", composto: "Composto" }[typeRaw] || typeRaw;
  const levelRaw = (catalog && catalog.level) || (view && view.level) || "";
  const level = { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" }[levelRaw] || levelRaw;
  const fav = FavoriteService.has(id);
  const secondary = (catalog ? catalog.secondaryMuscles : view && view.secondary) || [];
  const details = [
    ["Músculo principal", (catalog && catalog.primaryMuscle) || (view && (view.bodyPart || view.muscle))],
    ["Também trabalha", secondary.join(", ")],
    ["Equipamento", equipment],
    ["Tipo", type],
    ["Nível", level]
  ].filter((row) => row[1]);

  function addToPlan() {
    const e = view || { id };
    addExercisesToDay(state, [e]);
    refresh();
    const day = state.plan.split[state.planDay || 0];
    Alert.alert("Adicionado ao plano", name + " está em " + ((day && day.name) || "seu plano") + ".");
  }

  function begin() {
    const e = view || { id, sets: 3, reps: 12, kg: 0, rest: 60, name };
    startWorkout(name, [{ id: e.id, sets: e.sets, reps: e.reps, kg: e.kg, rest: e.rest }], { sourceType: "single", sourceId: e.id });
  }

  return (
    <Screen>
      <TopBar
        title={name}
        back
        right={(
          <HapticPressable
            style={styles.fav}
            onPress={() => { FavoriteService.toggle(id); refresh(); }}
            accessibilityLabel={fav ? "Tirar dos favoritos" : "Adicionar aos favoritos"}
          >
            <Ionicons name={fav ? "heart" : "heart-outline"} size={22} color={fav ? colors.accent : colors.text} />
          </HapticPressable>
        )}
      />
      {uri ? (
        <Image
          source={{ uri }}
          style={styles.gif}
          contentFit="contain"
          cachePolicy="memory-disk"
          autoplay
        />
      ) : null}
      {hasGuide ? (
        <View style={styles.seg}>
          <Segmented
            options={[{ id: "instructions", label: "Como fazer" }, { id: "muscle", label: "Detalhes" }]}
            value={tab}
            onChange={setTab}
          />
        </View>
      ) : <View style={styles.seg} />}
      {tab === "muscle" || !hasGuide ? (
        <Group>
          {details.map(([title, value], i) => (
            <Cell key={title} title={title} value={value} last={i === details.length - 1} />
          ))}
        </Group>
      ) : (
        <>
          {description ? <><Section>Descrição</Section><Text style={styles.p}>{description}</Text></> : null}
          {startPos ? <><Section>Posição inicial</Section><Text style={styles.p}>{startPos}</Text></> : null}
          {steps.length ? <Section>Execução</Section> : null}
          {steps.map((s, i) => <Text key={i} style={styles.p}>{i + 1}. {s}</Text>)}
          {errors.length ? <Section>Erros comuns</Section> : null}
          {errors.map((t, i) => <Text key={i} style={styles.p}>• {t.text || t}</Text>)}
          {tips.length ? <Section>Dicas</Section> : null}
          {tips.map((t, i) => <Text key={i} style={styles.p}>• {t.text || t}</Text>)}
        </>
      )}
      <View style={styles.actions}>
        <Button label="Adicionar ao plano" onPress={addToPlan} />
        <Button ghost label="Treinar só este agora" onPress={begin} />
      </View>
    </Screen>
  );
}

function styleFactory(c) {
  return {
  gif: { width: "100%", height: 260, backgroundColor: "#fff", borderRadius: 18 },
  fav: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  seg: { marginTop: 16 },
  actions: { marginTop: 20 },
  p: { color: c.muted2, fontSize: 16, lineHeight: 23, marginBottom: 8 }
};
}
