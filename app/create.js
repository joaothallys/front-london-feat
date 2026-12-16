import React, { useEffect, useMemo, useState } from "react";
import { Alert, FlatList, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, unwrap } from "@shared/api/client.js";
import { MUSCLE_ART } from "@shared/domain/muscle-art.js";
import { catalogToAppView } from "@shared/data/exercises/exerciseCatalog.js";
import { ChestLibraryService } from "@shared/services/exercises/ChestLibraryService.js";
import { SessionService } from "@shared/services/account/SessionService.js";
import { Button, Field } from "../src/components/ui.js";
import { ExerciseThumb } from "../src/components/ExerciseThumb.js";
import { HapticPressable } from "../src/components/HapticPressable.js";
import { MuscleArt } from "../src/components/MuscleArt.js";
import { useAppState } from "../src/state/AppState.js";
import { D } from "../src/catalog.js";
import { replacePlanDay } from "../src/plan.js";
import { useStyles, useTheme } from "../src/theme.js";

const TABS = [
  ["todos", "Todos"],
  ["muscle", "Por músculo"]
];

function one(value) {
  if (Array.isArray(value)) return value[0];
  return value;
}

function cloneItems(list) {
  return (list || []).map((it) => ({
    id: it.id || it.exerciseId,
    sets: Number(it.sets) || 3,
    reps: Number(it.reps) || 12,
    kg: Number(it.kg) || 0,
    rest: Number(it.rest || it.restSec) || 60
  })).filter((it) => it.id);
}

function historyList(row) {
  if (!row) return [];
  if (Array.isArray(row)) return row;
  if (Array.isArray(row.exercises)) return row.exercises;
  if (Array.isArray(row.lines)) return row.lines;
  if (Array.isArray(row.items)) return row.items;
  return [];
}

function itemsFromHistory(row) {
  return historyList(row).map((ex) => {
    const id = ex.exerciseId || ex.id;
    const sets = ex.sets;
    if (Array.isArray(sets)) {
      const work = sets.filter((s) => s && s.type !== "W");
      const first = work[0] || {};
      return {
        id,
        sets: work.length || 3,
        reps: Number(first.reps) || 12,
        kg: Number(first.kg) || 0,
        rest: Number(ex.rest || ex.restSec) || 60
      };
    }
    return {
      id,
      sets: Number(ex.sets) || 3,
      reps: Number(ex.reps) || 12,
      kg: Number(ex.kg) || 0,
      rest: Number(ex.rest || ex.restSec) || 60
    };
  }).filter((it) => it.id);
}

function toItem(ex) {
  const view = catalogToAppView(ex) || ex;
  return {
    id: view.id || ex.id,
    sets: view.sets || 3,
    reps: view.reps || 12,
    kg: view.kg || 12,
    rest: view.rest || 60
  };
}

function upsertCustom(state, workout) {
  const list = state.custom || [];
  const idx = list.findIndex((row) => String(row.id) === String(workout.id));
  if (idx >= 0) list[idx] = workout;
  else list.push(workout);
  state.custom = list;
}

export default function Create() {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  const params = useLocalSearchParams();
  const { state, refresh } = useAppState();
  const workoutId = String(one(params.id) || "");
  const planIndexRaw = one(params.planDay);
  const planIndex = planIndexRaw == null || planIndexRaw === "" ? null : Number(planIndexRaw);
  const historyId = String(one(params.history) || "");
  const programId = String(one(params.program) || "");
  const existing = workoutId ? (state.custom || []).find((row) => String(row.id) === workoutId) : null;
  const planDay = planIndex != null && !Number.isNaN(planIndex) && state.plan && state.plan.split
    ? state.plan.split[planIndex]
    : null;
  const program = programId ? (D.programs || []).find((row) => row.id === programId) : null;
  const mode = existing ? "saved" : planDay ? "plan" : historyId ? "history" : program ? "program" : "new";

  const [name, setName] = useState(() => {
    if (existing) return existing.name || "Meu treino";
    if (planDay) return planDay.name || "Dia";
    if (program) return program.name || "Meu treino";
    return "";
  });
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("todos");
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);
  const [muscle, setMuscle] = useState("");
  const [items, setItems] = useState(() => {
    if (existing) return cloneItems(existing.items);
    if (planDay) return cloneItems(planDay.items);
    if (program && program.split && program.split[0]) return cloneItems(program.split[0].items);
    return [];
  });

  useEffect(() => {
    if (!historyId) return;
    let cancelled = false;
    (async () => {
      let row = (state.history || []).find((item) => String(item.id) === historyId) || null;
      try {
        const remote = unwrap(await api.history.get(historyId));
        if (remote) row = remote;
      } catch (err) {}
      if (cancelled || !row) return;
      if (row.name) setName(row.name);
      const next = itemsFromHistory(row);
      if (next.length) setItems(next);
    })();
    return () => { cancelled = true; };
  }, [historyId]);

  const showMuscles = tab === "muscle" && !muscle && !q.trim();
  const picked = useMemo(() => {
    const map = {};
    items.forEach((it) => { map[it.id] = true; });
    return map;
  }, [items]);

  const list = useMemo(() => {
    if (showMuscles) return [];
    const opts = { q, sort: "popularidade" };
    if (tab === "muscle" && muscle) opts.category = muscle;
    return ChestLibraryService.query(opts);
  }, [tab, q, muscle, showMuscles]);

  function changeTab(id) {
    setTab(id);
    setMuscle("");
  }

  function leave() {
    if (muscle) {
      setMuscle("");
      return;
    }
    if (!touched) {
      router.back();
      return;
    }
    Alert.alert("Sair sem salvar?", "As mudanças nesta ficha serão perdidas.", [
      { text: "Continuar editando", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: () => router.back() }
    ]);
  }

  function toggle(ex) {
    setTouched(true);
    const next = toItem(ex);
    setItems((cur) => {
      if (cur.some((it) => it.id === next.id)) {
        return cur.filter((it) => it.id !== next.id);
      }
      return cur.concat(next);
    });
  }

  function remove(index) {
    setTouched(true);
    setItems((cur) => cur.filter((_, i) => i !== index));
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    const title = name.trim() || (mode === "plan" ? "Dia" : "Meu treino");
    if (mode === "plan") {
      replacePlanDay(state, planIndex, { name: title, items });
      refresh();
      router.replace("/(tabs)/home");
      return;
    }

    let id = existing ? existing.id : "c" + Date.now();
    const payload = { name: title, exercises: SessionService.payloadItems(items) };
    if (SessionService.hasToken()) {
      try {
        if (existing) {
          unwrap(await api.workouts.update(existing.id, payload));
        } else {
          const created = unwrap(await api.workouts.create(payload));
          id = (created && created.id) || id;
        }
      } catch (err) {}
    }
    upsertCustom(state, { id, name: title, items });
    refresh();
    router.navigate({ pathname: "/(tabs)/workouts", params: { open: "saved" } });
  }

  function renderExercise({ item: ex }) {
    const view = catalogToAppView(ex);
    const on = !!picked[ex.id];
    return (
      <HapticPressable style={styles.row} onPress={() => toggle(ex)}>
        <ExerciseThumb exercise={view} size={56} />
        <View style={styles.grow}>
          <Text style={styles.exName}>{ex.displayName}</Text>
          <Text style={styles.exMeta}>{ex.equipment || (view && view.equipment) || ""}</Text>
        </View>
        <View style={[styles.check, on && styles.checkOn]}>
          {on ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
        </View>
      </HapticPressable>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.top}>
        <HapticPressable style={styles.back} onPress={leave} accessibilityLabel="Voltar">
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </HapticPressable>
        <Text style={styles.title}>{mode === "saved" || mode === "plan" ? "Editar ficha" : "Nova ficha"}</Text>
      </View>

      <FlatList
        data={showMuscles ? MUSCLE_ART : list}
        keyExtractor={(row) => row.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View>
            <Field label={mode === "plan" ? "Nome do dia" : "Nome do treino"} value={name} onChangeText={(v) => { setName(v); setTouched(true); }} placeholder="Ex.: Peito e tríceps" autoCapitalize="words" />

            <Text style={styles.section}>{items.length ? "Na ficha (" + items.length + ")" : "Escolha os exercícios"}</Text>
            {items.length ? items.map((it, i) => {
              const view = ChestLibraryService.view(it.id);
              return (
                <View key={(it.id || "ex") + "-" + i} style={styles.picked}>
                  <ExerciseThumb exercise={view} size={44} />
                  <Text style={styles.pickedName} numberOfLines={1}>{view ? view.name : it.id}</Text>
                  <HapticPressable onPress={() => remove(i)} hitSlop={12} accessibilityLabel="Tirar da ficha">
                    <Ionicons name="close" size={18} color={colors.muted} />
                  </HapticPressable>
                </View>
              );
            }) : (
              <Text style={styles.hint}>Toque para adicionar. Toque de novo para tirar.</Text>
            )}

            <View style={styles.search}>
              <Ionicons name="search" size={18} color={colors.muted} />
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder="Buscar por nome"
                placeholderTextColor={colors.muted}
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {q ? (
                <HapticPressable onPress={() => setQ("")}>
                  <Ionicons name="close-circle" size={18} color={colors.muted} />
                </HapticPressable>
              ) : null}
            </View>

            <View style={styles.tabs}>
              {TABS.map(([id, label]) => (
                <HapticPressable key={id} style={[styles.tab, tab === id && styles.tabOn]} onPress={() => changeTab(id)}>
                  <Text style={[styles.tabTxt, tab === id && styles.tabTxtOn]}>{label}</Text>
                </HapticPressable>
              ))}
            </View>

            {muscle ? (
              <HapticPressable style={styles.muscleChip} onPress={() => setMuscle("")}>
                <Text style={styles.muscleChipT}>
                  {(MUSCLE_ART.find((m) => m.id === muscle) || {}).label || muscle}
                </Text>
                <Ionicons name="close" size={14} color={colors.text} />
              </HapticPressable>
            ) : null}

            {!showMuscles ? (
              <Text style={styles.count}>
                {list.length} exercício{list.length === 1 ? "" : "s"}
                {q.trim() ? " para “" + q.trim() + "”" : ""}
              </Text>
            ) : (
              <Text style={styles.count}>Filtre por grupo muscular</Text>
            )}
          </View>
        }
        renderItem={
          showMuscles
            ? ({ item: m }) => (
              <HapticPressable style={styles.muscleRow} onPress={() => setMuscle(m.id)}>
                <MuscleArt id={m.id} width={44} height={44} />
                <Text style={styles.exName}>{m.label}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </HapticPressable>
            )
            : renderExercise
        }
        ListEmptyComponent={
          showMuscles ? null : <Text style={styles.empty}>Nenhum exercício encontrado.</Text>
        }
        ListFooterComponent={<View style={{ height: 88 }} />}
      />

      <View style={styles.footer}>
        <Button
          label={saving ? "Salvando…" : mode === "saved" || mode === "plan" ? "Salvar alterações" : "Salvar ficha"}
          onPress={save}
          disabled={!items.length || saving}
        />
      </View>
    </SafeAreaView>
  );
}

function styleFactory(c) {
  return {
  safe: { flex: 1, backgroundColor: c.bg },
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, marginBottom: 4 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, textAlign: "center", color: c.text, fontSize: 18, fontWeight: "700", marginRight: 40 },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  section: { color: c.text, fontSize: 17, fontWeight: "700", letterSpacing: -0.2, marginTop: 4, marginBottom: 8 },
  hint: { color: c.muted, fontSize: 13, lineHeight: 18, marginBottom: 12 },
  picked: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  pickedName: { flex: 1, color: c.text, fontWeight: "700" },
  search: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.surface, borderRadius: 14, paddingHorizontal: 12, height: 44, marginTop: 8, borderWidth: 1, borderColor: "transparent" },
  input: { flex: 1, color: c.text, fontSize: 16 },
  tabs: { flexDirection: "row", marginTop: 12, marginBottom: 8, backgroundColor: c.surface, borderRadius: 12, padding: 3 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 10 },
  tabOn: { backgroundColor: c.surface3 },
  tabTxt: { color: c.muted, fontWeight: "600", fontSize: 13 },
  tabTxtOn: { color: c.text },
  muscleChip: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: c.redSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 8 },
  muscleChipT: { color: c.text, fontWeight: "700", fontSize: 12 },
  count: { color: c.muted, fontSize: 12, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  muscleRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  grow: { flex: 1 },
  exName: { flex: 1, color: c.text, fontSize: 16, fontWeight: "700" },
  exMeta: { color: c.muted, fontSize: 12, marginTop: 2 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: c.muted, alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: c.red, borderColor: c.red },
  empty: { color: c.muted, textAlign: "center", marginTop: 24 },
  footer: { paddingHorizontal: 16, paddingBottom: 12, paddingTop: 4, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.bg }
};
}
