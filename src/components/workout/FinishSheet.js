import React, { useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { HapticPressable } from "../HapticPressable.js";
import { anySetDone } from "../../session/finishPayload.js";
import { useStyles, useTheme } from "../../theme.js";
import { computeWorkoutStats, fmtInt } from "../../workout/stats.js";

export function FinishSheet({ visible, live, busy, onClose, onConfirm }) {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  const [duration, setDuration] = useState(() => computeWorkoutStats(live).duration);
  const stats = useMemo(() => computeWorkoutStats(live, duration), [live, duration]);

  // A folha fica montada desde o início do treino; recalcula a duração ao abrir.
  useEffect(() => {
    if (visible && live) setDuration(computeWorkoutStats(live).duration);
  }, [visible]);

  function editDuration() {
    Alert.prompt("Duração", "Minutos do treino", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "OK",
        onPress: (value) => {
          const n = Math.max(1, Math.min(600, Math.round(Number(String(value).replace(",", ".")) || duration)));
          setDuration(n);
        }
      }
    ], "plain-text", String(duration), "numeric");
  }

  // Sem nenhuma série marcada, o app conta todas como feitas. Avisa antes de salvar.
  const noneDone = !!live && !anySetDone(live);

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="slide" presentationStyle="overFullScreen" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.wrap}>
        <Pressable style={styles.dim} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.head}>
            <Text style={styles.title}>Concluir treino</Text>
            <HapticPressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.text} />
            </HapticPressable>
          </View>

          <View style={styles.topRow}>
            <HapticPressable style={styles.dur} onPress={editDuration}>
              <Text style={styles.durTxt}>{stats.duration} min</Text>
              <Ionicons name="pencil" size={14} color={colors.muted} />
            </HapticPressable>
            <View style={styles.doneRow}>
              <Text style={styles.doneTxt}>{stats.completedCount}/{stats.exerciseCount} exercícios</Text>
            </View>
          </View>
          <Text style={styles.muscles}>{stats.muscleLabels.join(" • ") || "Treino"}</Text>

          <View style={styles.metrics}>
            <Metric value={fmtInt(stats.volume)} label="kg no total" />
            <Metric value={fmtInt(stats.reps)} label="Repetições" />
            <Metric value={fmtInt(stats.calories)} label="kcal" />
          </View>

          {noneDone ? (
            <Text style={styles.warn}>Você não marcou nenhuma série. Se salvar agora, todas contam como feitas.</Text>
          ) : null}

          <HapticPressable style={styles.cta} onPress={() => onConfirm({ photo: null, durationMin: stats.duration })} disabled={busy}>
            <Text style={styles.ctaTxt}>{busy ? "Salvando…" : "Salvar treino"}</Text>
          </HapticPressable>
        </View>

      </GestureHandlerRootView>
    </Modal>
  );
}

function Metric({ value, label }) {
  const styles = useStyles(styleFactory);
  return (
    <View style={styles.metric}>
      <Text style={styles.metricVal}>{value}</Text>
      <Text style={styles.metricLbl}>{label}</Text>
    </View>
  );
}

function styleFactory(c) {
  return {
    wrap: { flex: 1, justifyContent: "flex-end" },
    dim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },
    sheet: { backgroundColor: c.bg2, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 28 },
    head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14, gap: 10 },
    title: { color: c.text, fontWeight: "700", fontSize: 20, flex: 1 },
    topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    dur: { flexDirection: "row", alignItems: "center", gap: 6 },
    durTxt: { color: c.text, fontWeight: "700", fontSize: 18 },
    doneRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    doneTxt: { color: c.text, fontWeight: "700" },
    muscles: { color: c.muted2, fontSize: 13, marginBottom: 16 },
    metrics: { flexDirection: "row", marginBottom: 18 },
    metric: { flex: 1, alignItems: "center", gap: 4 },
    metricVal: { color: c.text, fontWeight: "700", fontSize: 20 },
    metricLbl: { color: c.muted, fontSize: 11, textAlign: "center" },
    warn: { color: c.muted2, fontSize: 14, lineHeight: 20, marginBottom: 14 },
    cta: { height: 52, borderRadius: 16, backgroundColor: c.red, alignItems: "center", justifyContent: "center" },
    ctaTxt: { color: "#fff", fontWeight: "700", fontSize: 16, letterSpacing: -0.2 },
  };
}
