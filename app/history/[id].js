import React, { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { api, unwrap } from "@shared/api/client.js";
import { Empty, Screen, TopBar } from "../../src/components/ui.js";
import { HapticPressable } from "../../src/components/HapticPressable.js";
import { openWorkoutShare } from "../../src/session/presentSummary.js";
import { useAppState } from "../../src/state/AppState.js";
import { useLive } from "../../src/state/LiveSession.js";
import { exerciseOf } from "../../src/catalog.js";
import { useStyles, useTheme } from "../../src/theme.js";

function asList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (Array.isArray(value.exercises)) return value.exercises;
  if (Array.isArray(value.lines)) return value.lines;
  if (Array.isArray(value.data)) return value.data;
  return [];
}

function nameOf(id) {
  const e = exerciseOf(id);
  return (e && e.name) || id;
}

export default function HistoryDetail() {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  const { id } = useLocalSearchParams();
  const { state } = useAppState();
  const { setSummary } = useLive();
  const local = (state.history || []).find((row) => String(row.id) === String(id)) || null;
  const [row, setRow] = useState(local);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const remote = unwrap(await api.history.get(id));
      setRow(remote || local || null);
    } catch (err) {
      setRow(local || null);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const exercises = asList(row);
  return (
    <Screen>
      <TopBar
        title={(row && row.name) || "Treino"}
        back
        right={
          id ? (
            <HapticPressable
              style={styles.editBtn}
              accessibilityLabel="Salvar como ficha"
              onPress={() => router.push({ pathname: "/create", params: { history: id } })}
            >
              <Ionicons name="bookmark-outline" size={20} color={colors.text} />
            </HapticPressable>
          ) : null
        }
      />
      {row ? (
        <>
          <Text style={styles.meta}>
            {(row.durationMin || row.duration || 0) + " min · " + Math.round(row.volumeKg || row.volume || 0) + " kg · " + (row.calories || 0) + " kcal"}
          </Text>
          <HapticPressable
            style={styles.share}
            onPress={() => {
              const local = (state.history || []).find((item) => String(item.id) === String(id)) || null;
              openWorkoutShare(local, row, setSummary);
            }}
          >
            <Ionicons name="share-outline" size={18} color="#fff" />
            <Text style={styles.shareTxt}>Compartilhar</Text>
          </HapticPressable>
        </>
      ) : null}
      {exercises.length ? exercises.map((ex, i) => {
        const title = ex.name || nameOf(ex.exerciseId || ex.id);
        const sets = ex.sets;
        return (
          <View key={(ex.exerciseId || ex.id || i) + "-" + i} style={styles.card}>
            <Text style={styles.name}>{title}</Text>
            {Array.isArray(sets) ? sets.filter((s) => s && s.type !== "W").map((s, si) => (
              <Text key={si} style={styles.set}>{(si + 1) + "ª série: " + (Number(s.kg) ? String(s.kg).replace(".", ",") + " kg × " : "") + (s.reps || 0) + (Number(s.kg) ? "" : " repetições")}</Text>
            )) : (
              <Text style={styles.set}>{ex.detail || ((ex.sets || 0) + " séries")}</Text>
            )}
          </View>
        );
      }) : <Empty>Não foi possível abrir este treino.</Empty>}
    </Screen>
  );
}

function styleFactory(c) {
  return {
    meta: { color: c.muted, marginBottom: 12 },
    card: { backgroundColor: c.surface, borderRadius: 16, padding: 14, marginBottom: 10 },
    name: { color: c.text, fontWeight: "700", marginBottom: 8 },
    set: { color: c.muted2, marginTop: 4 },
    editBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" },
    share: { height: 48, borderRadius: 16, backgroundColor: c.red, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 16 },
    shareTxt: { color: "#fff", fontWeight: "700", fontSize: 15 }
  };
}
