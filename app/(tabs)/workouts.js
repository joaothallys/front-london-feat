import React, { useEffect, useMemo, useState } from "react";
import { Alert, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ScrollView } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";
import { Empty, Row, Segmented } from "../../src/components/ui.js";
import { ExerciseThumb } from "../../src/components/ExerciseThumb.js";
import { HapticPressable } from "../../src/components/HapticPressable.js";
import Swipeable from "../../src/components/Swipeable.js";
import { useAppState } from "../../src/state/AppState.js";
import { D, exerciseOf } from "../../src/catalog.js";
import { SessionService } from "@shared/services/account/SessionService.js";
import { api } from "@shared/api/client.js";
import { fmtInt } from "../../src/workout/stats.js";
import { useStyles, useTheme } from "../../src/theme.js";

const TABS = [
  ["saved", "Fichas"],
  ["programs", "Programas"],
  ["done", "Histórico"]
];

function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
}

function DeleteAction({ onPress, styles }) {
  return (
    <HapticPressable style={styles.delete} onPress={onPress}>
      <Ionicons name="trash" size={18} color="#fff" />
      <Text style={styles.deleteTxt}>Apagar</Text>
    </HapticPressable>
  );
}

function EditBtn({ onPress, styles, colors }) {
  return (
    <HapticPressable style={styles.editBtn} onPress={onPress} hitSlop={8} accessibilityLabel="Editar ficha">
      <Ionicons name="pencil-outline" size={16} color={colors.muted} />
    </HapticPressable>
  );
}

export default function Workouts() {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  const params = useLocalSearchParams();
  const { state, refresh } = useAppState();
  const [tab, setTab] = useState("saved");

  // A aba fica montada: cada navegação com `open` precisa trocar o segmento.
  useEffect(() => {
    if (!TABS.some(([id]) => id === params.open)) return;
    setTab(params.open);
    router.setParams({ open: undefined });
  }, [params.open]);
  const saved = state.custom || [];
  const programs = D.programs || [];
  const done = useMemo(() => {
    return (state.history || []).slice().sort((a, b) => {
      return new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime();
    });
  }, [state.history]);

  function removeSaved(workout) {
    Alert.alert("Excluir ficha?", workout.name + " vai sair da sua lista.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: () => {
          state.custom = (state.custom || []).filter((row) => row.id !== workout.id);
          refresh();
          if (SessionService.hasToken() && workout.id) {
            api.workouts.remove(workout.id).catch(() => {});
          }
        }
      }
    ]);
  }

  function removeDone(row) {
    Alert.alert("Excluir treino?", (row.name || "Este treino") + " sai do histórico.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: () => {
          state.history = (state.history || []).filter((item) => String(item.id) !== String(row.id));
          state.pendingSessions = (state.pendingSessions || []).filter((job) => String(job.localId) !== String(row.id));
          refresh();
          if (SessionService.hasToken() && row.id && String(row.id).indexOf("local-") !== 0 && String(row.id).indexOf("w") !== 0) {
            api.history.remove(row.id).catch(() => {});
          }
        }
      }
    ]);
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <Text style={styles.title}>Treinos</Text>
          <HapticPressable style={styles.fast} onPress={() => router.push("/fast")}>
            <Ionicons name="timer-outline" size={16} color={colors.text} />
            <Text style={styles.fastTxt}>Treino rápido</Text>
          </HapticPressable>
        </View>

        <Segmented options={TABS} value={tab} onChange={setTab} />

        {tab === "done" ? (
          done.length ? (
            <View style={styles.list}>
              {done.map((h) => (
                <Swipeable
                  key={h.id}
                  overshootRight={false}
                  renderRightActions={() => <DeleteAction styles={styles} onPress={() => removeDone(h)} />}
                >
                  <View style={styles.savedRow}>
                    <HapticPressable
                      style={styles.savedMain}
                      onPress={() => router.push("/history/" + encodeURIComponent(h.id))}
                    >
                      <View style={styles.grow}>
                        <Text style={styles.savedName}>{h.name || "Treino"}</Text>
                        <Text style={styles.savedMeta}>
                          {fmtDate(h.date) + " · " + (h.duration || 0) + " min · " + fmtInt(h.volume) + " kg"}
                        </Text>
                        {h.pendingSync ? (
                          <View style={styles.pending}>
                            <Ionicons name="cloud-upload-outline" size={12} color={colors.amber} />
                            <Text style={styles.pendingTxt}>Aguardando conexão para sincronizar</Text>
                          </View>
                        ) : null}
                      </View>
                    </HapticPressable>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </View>
                </Swipeable>
              ))}
            </View>
          ) : (
            <View style={styles.blank}>
              <View style={styles.blankIcon}>
                <Ionicons name="barbell-outline" size={28} color={colors.muted} />
              </View>
              <Text style={styles.blankT}>Nenhum treino no histórico</Text>
              <Text style={styles.blankS}>Quando você concluir um treino, ele aparece aqui.</Text>
            </View>
          )
        ) : null}

        {tab === "saved" ? (
          <>
            <HapticPressable style={styles.create} onPress={() => router.push("/create")}>
              <View style={styles.createIcon}>
                <Ionicons name="add" size={22} color="#fff" />
              </View>
              <View style={styles.grow}>
                <Text style={styles.createT}>Nova ficha</Text>
                <Text style={styles.createS}>Escolha os exercícios e salve para repetir</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </HapticPressable>

            <Text style={styles.section}>Minhas fichas</Text>
            {saved.length ? (
              <View style={styles.list}>
                {saved.map((c) => (
                  <Swipeable
                    key={c.id}
                    overshootRight={false}
                    renderRightActions={() => <DeleteAction styles={styles} onPress={() => removeSaved(c)} />}
                  >
                    <View style={styles.savedRow}>
                      <HapticPressable
                        style={styles.savedMain}
                        onPress={() => router.push("/workout/" + encodeURIComponent(c.id))}
                      >
                        <ExerciseThumb exercise={exerciseOf(c.items[0] && c.items[0].id)} />
                        <View style={styles.grow}>
                          <Text style={styles.savedName}>{c.name}</Text>
                          <Text style={styles.savedMeta}>
                            {(c.items || []).length + " exercício" + ((c.items || []).length === 1 ? "" : "s")}
                          </Text>
                        </View>
                      </HapticPressable>
                      <EditBtn
                        styles={styles}
                        colors={colors}
                        onPress={() => router.push({ pathname: "/create", params: { id: c.id } })}
                      />
                    </View>
                  </Swipeable>
                ))}
              </View>
            ) : (
              <View style={styles.blank}>
                <View style={styles.blankIcon}>
                  <Ionicons name="bookmark-outline" size={28} color={colors.muted} />
                </View>
                <Text style={styles.blankT}>Nenhuma ficha ainda</Text>
                <Text style={styles.blankS}>Crie uma ficha ou salve um dia do seu plano.</Text>
              </View>
            )}
          </>
        ) : null}

        {tab === "programs" ? (
          programs.length ? (
            <View style={styles.list}>
              {programs.map((p) => (
                <Row
                  key={p.id}
                  title={p.name}
                  subtitle={p.days + " dias por semana · " + (p.blurb || "")}
                  onPress={() => router.push("/program/" + p.id)}
                />
              ))}
            </View>
          ) : <Empty>Nenhum programa.</Empty>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function styleFactory(c) {
  return {
    safe: { flex: 1, backgroundColor: c.bg },
    flex: { flex: 1 },
    pad: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 108 },
    head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
    title: { color: c.text, fontSize: 34, fontWeight: "700", letterSpacing: -0.4 },
    fast: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: c.surface, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: "transparent" },
    fastTxt: { color: c.text, fontWeight: "700", fontSize: 13 },
    create: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.surface, borderRadius: 18, padding: 14, marginBottom: 22, borderWidth: 1, borderColor: "transparent" },
    createIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.red, alignItems: "center", justifyContent: "center" },
    grow: { flex: 1 },
    createT: { color: c.text, fontWeight: "700", fontSize: 16 },
    createS: { color: c.muted, fontSize: 12, marginTop: 3, lineHeight: 16 },
    section: { color: c.text, fontSize: 17, fontWeight: "700", letterSpacing: -0.2, marginBottom: 10 },
    list: { gap: 8 },
    savedRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.surface, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: "transparent" },
    savedMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
    savedName: { color: c.text, fontWeight: "700", fontSize: 15 },
    savedMeta: { color: c.muted, fontSize: 12, marginTop: 2 },
    pending: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
    pendingTxt: { color: c.amber, fontSize: 11, fontWeight: "700" },
    editBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.surface3, alignItems: "center", justifyContent: "center" },
    delete: { backgroundColor: c.danger, width: 88, alignItems: "center", justifyContent: "center", borderRadius: 16, marginLeft: 8 },
    deleteTxt: { color: "#fff", fontWeight: "700", fontSize: 11, marginTop: 4 },
    blank: { alignItems: "center", paddingVertical: 36, paddingHorizontal: 24 },
    blankIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: c.surface, alignItems: "center", justifyContent: "center", marginBottom: 14, borderWidth: 1, borderColor: "transparent" },
    blankT: { color: c.text, fontWeight: "700", fontSize: 17 },
    blankS: { color: c.muted, fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 6, maxWidth: 260 }
  };
}
