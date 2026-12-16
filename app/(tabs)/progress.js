import React, { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Circle, Polyline } from "react-native-svg";
import { api, unwrap } from "@shared/api/client.js";
import { SessionService } from "@shared/services/account/SessionService.js";
import { Cell, Empty, Group, Screen, Segmented } from "../../src/components/ui.js";
import { ExerciseThumb } from "../../src/components/ExerciseThumb.js";
import { HapticPressable } from "../../src/components/HapticPressable.js";
import { MuscleArt } from "../../src/components/MuscleArt.js";
import { exerciseOf } from "../../src/catalog.js";
import { useAppState } from "../../src/state/AppState.js";
import { useStyles, useTheme } from "../../src/theme.js";
import { daysInMonth, firstWeekday, monthLabel } from "../../src/stats.js";

const RANGES = [
  ["week", "Semana"],
  ["month", "Mês"],
  ["year", "Ano"],
  ["all", "Tudo"]
];
const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];
const MUSCLE = {
  peito: "Peito",
  costas: "Costas",
  ombros: "Ombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  quadriceps: "Quadríceps",
  gluteos: "Glúteos",
  posterior: "Posteriores",
  abdomen: "Abdômen",
  adutores: "Adutores",
  abdutores: "Abdutores",
  panturrilha: "Panturrilhas",
  trapezio: "Trapézio",
  antebracos: "Antebraços",
  obliquos: "Oblíquos",
  lombar: "Lombar",
  pernas: "Quadríceps",
  outros: "Outros"
};

function fmtVol(n) {
  const v = Number(n) || 0;
  if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(".", ",") + "k";
  return String(Math.round(v));
}

function fmtKg(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  const r = Math.round(v * 10) / 10;
  return String(r).replace(".", ",");
}

function kgOf(row) {
  return Number((row && (row.weightKg || row.weight)) || 0);
}

function muscleName(id) {
  return MUSCLE[id] || id;
}

function periodCopy(range) {
  if (range === "year") return "neste ano";
  if (range === "all") return "em todo o histórico";
  return "neste mês";
}

function localDate(d) {
  const x = d || new Date();
  return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
}

function asList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (Array.isArray(value.data)) return value.data;
  if (Array.isArray(value.items)) return value.items;
  return [];
}

function bucketLabel(bucket, range) {
  if (!bucket) return "";
  if (range === "all") {
    const parts = String(bucket).split("-");
    return Number(parts[1]) + "/" + String(parts[0]).slice(2);
  }
  const d = new Date(String(bucket).slice(0, 10) + "T12:00:00");
  if (Number.isNaN(d.getTime())) return String(bucket).slice(8, 10);
  if (range === "year") return d.getDate() + "/" + (d.getMonth() + 1);
  return String(d.getDate());
}

function exerciseName(row) {
  const e = exerciseOf(row.exerciseId);
  return (e && e.name) || row.displayName || row.exerciseId;
}

// Sem a API, soma o histórico guardado no aparelho.
function localSummary(history, range) {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  if (range === "week") from.setDate(from.getDate() - 6);
  else if (range === "month") from.setDate(1);
  else if (range === "year") from.setMonth(0, 1);
  else from.setTime(0);
  return (history || []).filter((h) => new Date(h.date) >= from).reduce((sum, h) => ({
    workouts: sum.workouts + 1,
    durationMin: sum.durationMin + (Number(h.duration) || 0),
    volumeKg: sum.volumeKg + (Number(h.volume) || 0)
  }), { workouts: 0, durationMin: 0, volumeKg: 0 });
}

function localSeries(history, range) {
  const rows = (history || []).filter((h) => !Number.isNaN(new Date(h.date).getTime()));
  const sums = {};
  const keyOf = (d) => {
    if (range === "all") return localDate(d).slice(0, 7);
    if (range !== "year") return localDate(d);
    const monday = new Date(d);
    monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return localDate(monday);
  };
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  if (range === "week") from.setDate(from.getDate() - 6);
  else if (range === "month") from.setDate(1);
  else if (range === "year") from.setMonth(0, 1);
  else from.setTime(0);
  rows.filter((h) => new Date(h.date) >= from).forEach((h) => {
    const key = keyOf(new Date(h.date));
    sums[key] = (sums[key] || 0) + (Number(h.volume) || 0);
  });
  if (!Object.keys(sums).length) return [];
  if (range === "week") {
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(from);
      d.setDate(from.getDate() + i);
      sums[localDate(d)] = sums[localDate(d)] || 0;
    }
  }
  return Object.keys(sums).sort().slice(-12).map((bucket) => ({ bucket, volumeKg: sums[bucket] }));
}

// Dias seguidos até hoje, ou até ontem quando o treino de hoje ainda não foi feito.
function localStreak(history) {
  const days = new Set((history || []).map((h) => localDate(new Date(h.date))));
  const d = new Date();
  if (!days.has(localDate(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(localDate(d))) {
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export default function Progress() {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  const { state } = useAppState();
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [picked, setPicked] = useState(null);
  const [range, setRange] = useState("week");
  const [dash, setDash] = useState(null);
  const [calendar, setCalendar] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [muscles, setMuscles] = useState([]);
  const [weights, setWeights] = useState([]);
  const [busy, setBusy] = useState(true);

  const load = useCallback(async () => {
    if (!SessionService.hasToken()) {
      setBusy(false);
      return;
    }
    setBusy(true);
    const muscleRange = range === "week" ? "month" : range;
    const pick = (res) => (res.status === "fulfilled" ? res.value : null);
    const inner = (v) => (v && v.data ? v.data : v);
    const [p, cal, ex, mus, body] = (await Promise.allSettled([
      api.progress.get(range).then(unwrap),
      api.progress.calendar(cursor.y, cursor.m + 1).then(unwrap),
      api.progress.exercises("all").then(unwrap),
      api.progress.muscles(muscleRange).then(unwrap),
      api.body.get().then(unwrap)
    ])).map(pick);
    setDash(inner(p) || null);
    setCalendar(asList(inner(cal)));
    setExercises(asList(inner(ex)));
    setMuscles(asList(inner(mus)));
    const bodyList = asList(body && body.history ? body.history : body);
    setWeights(bodyList.filter((row) => row && (row.weightKg || row.weight)).slice(-12));
    setBusy(false);
  }, [range, cursor.y, cursor.m]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const summary = (dash && dash.summary) || (busy ? {} : localSummary(state.history, range));
  const series = dash ? dash.series || [] : busy ? [] : localSeries(state.history, range);
  const streak = dash ? dash.streakDays || 0 : busy ? 0 : localStreak(state.history);
  const top = (dash && dash.topSessions) || [];
  const byDate = useMemo(() => {
    const map = {};
    // Sem resposta da API (offline), o calendário usa o histórico do aparelho.
    if (!calendar.length) {
      (state.history || []).forEach((h) => {
        const d = new Date(h.date);
        if (Number.isNaN(d.getTime())) return;
        const key = localDate(d);
        const row = map[key] || (map[key] = { date: key, workouts: 0, volumeKg: 0, sessionIds: [] });
        row.workouts += 1;
        row.volumeKg += Number(h.volume) || 0;
        row.sessionIds.push(h.id);
      });
    }
    calendar.forEach((row) => { map[row.date] = row; });
    return map;
  }, [calendar, state.history]);
  const cells = useMemo(() => {
    const total = daysInMonth(cursor.y, cursor.m);
    const pad = firstWeekday(cursor.y, cursor.m);
    const out = [];
    for (let i = 0; i < pad; i += 1) out.push(null);
    for (let d = 1; d <= total; d += 1) out.push(d);
    return out;
  }, [cursor]);
  const maxBar = Math.max(1, ...series.map((p) => Number(p.volumeKg) || 0));
  const pickedRow = picked ? byDate[picked] : null;
  const today = localDate();
  const muscleRank = useMemo(() => {
    return muscles
      .map((m) => ({ ...m, vol: Number(m.volumeKg) || 0 }))
      .filter((m) => m.vol > 0)
      .sort((a, b) => b.vol - a.vol);
  }, [muscles]);
  const muscleTotal = muscleRank.reduce((n, m) => n + m.vol, 0);
  const topMuscle = muscleRank[0] || null;
  const weightSeries = weights.map(kgOf).filter((n) => n > 0);
  const weightNow = weightSeries[weightSeries.length - 1] || 0;
  const weightDelta = weightSeries.length > 1 ? weightNow - weightSeries[0] : 0;
  const weightGoal = Number((state.bodyMeasures && state.bodyMeasures.weightGoal) || 0) || 0;
  const recs = useMemo(() => {
    return exercises.slice().sort((a, b) => {
      const aHit = Number(a.lastKg) === Number(a.bestKg) && Number(a.bestKg) > 0 ? 1 : 0;
      const bHit = Number(b.lastKg) === Number(b.bestKg) && Number(b.bestKg) > 0 ? 1 : 0;
      if (bHit !== aHit) return bHit - aHit;
      return (Number(b.bestKg) || 0) - (Number(a.bestKg) || 0);
    });
  }, [exercises]);

  function pickDay(d) {
    if (!d) return;
    const key = cursor.y + "-" + String(cursor.m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
    setPicked(picked === key ? null : key);
  }

  function shiftMonth(delta) {
    const date = new Date(cursor.y, cursor.m + delta, 1);
    setCursor({ y: date.getFullYear(), m: date.getMonth() });
    setPicked(null);
  }

  function openSession(id) {
    if (!id) return;
    router.push("/history/" + encodeURIComponent(id));
  }

  return (
    <Screen>
      <Text style={styles.title}>Progresso</Text>

      <View style={styles.monthRow}>
        <HapticPressable onPress={() => shiftMonth(-1)} style={styles.nav} accessibilityLabel="Mês anterior">
          <Ionicons name="chevron-back" size={18} color={colors.text} />
        </HapticPressable>
        <Text style={styles.month}>{monthLabel(cursor.y, cursor.m)}</Text>
        <HapticPressable onPress={() => shiftMonth(1)} style={styles.nav} accessibilityLabel="Próximo mês">
          <Ionicons name="chevron-forward" size={18} color={colors.text} />
        </HapticPressable>
      </View>

      <View style={styles.weekHead}>
        {WEEK.map((d, i) => <Text key={d + i} style={styles.weekLbl}>{d}</Text>)}
      </View>
      <View style={styles.grid}>
        {cells.map((d, i) => {
          if (!d) return <View key={"e" + i} style={styles.cell} />;
          const key = cursor.y + "-" + String(cursor.m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
          const hit = byDate[key];
          const on = picked === key;
          return (
            <HapticPressable key={key} style={styles.cell} onPress={() => pickDay(d)}>
              <View style={[styles.dot, hit ? styles.dotOn : null, on && styles.dotPick, key === today && !hit && styles.dotToday]}>
                <Text style={[styles.dayTxt, hit && styles.dayTxtOn]}>{d}</Text>
              </View>
            </HapticPressable>
          );
        })}
      </View>

      {pickedRow ? ((pickedRow.sessionIds || []).length ? pickedRow.sessionIds : [null]).map((id, i) => {
        const known = (state.history || []).find((h) => String(h.id) === String(id));
        return (
          <HapticPressable key={id || i} style={styles.session} disabled={!id} onPress={() => openSession(id)}>
            <View style={styles.grow}>
              <Text style={styles.sessionName}>{(known && known.name) || "Treino"}</Text>
              <Text style={styles.sessionMeta}>
                {known ? (known.duration || 0) + " min · " + fmtVol(known.volume) + " kg" : fmtVol(pickedRow.volumeKg) + " kg no dia"}
              </Text>
            </View>
            {id ? <Ionicons name="chevron-forward" size={16} color={colors.muted} /> : null}
          </HapticPressable>
        );
      }) : null}

      <View style={styles.chips}>
        <Segmented options={RANGES} value={range} onChange={setRange} />
      </View>

      <View style={styles.stats}>
        <Stat n={summary.workouts || 0} l="Treinos" />
        <Stat n={summary.durationMin || 0} l="Minutos" />
        <Stat n={fmtVol(summary.volumeKg)} l="kg no total" />
      </View>

      <Text style={styles.section}>Volume</Text>
      {series.length ? (
        <View style={styles.chart}>
          {series.map((p, i) => (
            <View key={(p.bucket || i) + "-" + i} style={styles.barCol}>
              <View style={styles.barTrack}>
                <View style={[styles.bar, { height: Math.max(4, ((Number(p.volumeKg) || 0) / maxBar) * 96) }]} />
              </View>
              <Text style={styles.barLbl}>{bucketLabel(p.bucket, range)}</Text>
            </View>
          ))}
        </View>
      ) : <Empty>{busy ? "Carregando…" : "Conclua um treino para ver o gráfico."}</Empty>}

      <View style={styles.insight}>
        <View style={styles.grow}>
          <Text style={styles.insightK}>Sequência</Text>
          <Text style={styles.insightV}>{streak} dia{streak === 1 ? "" : "s"}</Text>
        </View>
        {dash && dash.weeklyGoal && dash.weeklyGoal.goal ? (
          <View style={styles.grow}>
            <Text style={styles.insightK}>Meta da semana</Text>
            <Text style={styles.insightV}>
              {((dash && dash.weeklyGoal && dash.weeklyGoal.done) || 0)}/{((dash && dash.weeklyGoal && dash.weeklyGoal.goal) || 0)} treinos
            </Text>
          </View>
        ) : null}
      </View>

      {muscleRank.length ? (
        <>
          <Block
            title="Volume por músculo"
            hint={"Quilos levantados " + periodCopy(range)}
          />
          {topMuscle ? (
            <View style={styles.hero}>
              <MuscleArt id={topMuscle.muscleId} width={72} height={72} />
              <View style={styles.grow}>
                <Text style={styles.heroK}>Mais trabalhado</Text>
                <Text style={styles.heroT}>{muscleName(topMuscle.muscleId)}</Text>
                <Text style={styles.heroS}>
                  {muscleTotal ? Math.round((topMuscle.vol / muscleTotal) * 100) : 0}% do volume  ·  {fmtVol(topMuscle.vol)} kg
                </Text>
              </View>
            </View>
          ) : null}
          {muscleRank.slice(1).map((m) => {
            const max = Math.max(1, muscleRank[0].vol);
            const share = muscleTotal ? Math.round((m.vol / muscleTotal) * 100) : 0;
            return (
              <View key={m.muscleId} style={styles.muscle}>
                <MuscleArt id={m.muscleId} width={40} height={40} />
                <View style={styles.grow}>
                  <View style={styles.muscleTop}>
                    <Text style={styles.muscleLbl}>{muscleName(m.muscleId)}</Text>
                    <Text style={styles.muscleVol}>{share}%</Text>
                  </View>
                  <View style={styles.muscleBar}>
                    <View style={[styles.muscleFill, { width: Math.max(8, (m.vol / max) * 100) + "%" }]} />
                  </View>
                </View>
                <Text style={styles.muscleKg}>{fmtVol(m.vol)}</Text>
              </View>
            );
          })}
        </>
      ) : null}

      <Block
        title="Peso corporal"
      />
      {weightSeries.length ? (
        <View style={styles.card}>
          <View style={styles.weightHead}>
            <View style={styles.grow}>
              <Text style={styles.heroK}>Agora</Text>
              <Text style={styles.weightN}>{fmtKg(weightNow)} kg</Text>
              {weightSeries.length > 1 ? (
                <Text style={[styles.weightDelta, weightDelta < 0 ? styles.down : weightDelta > 0 ? styles.up : null]}>
                  {weightDelta === 0
                    ? "Estável nas medições"
                    : (weightDelta > 0 ? "+" : "") + fmtKg(weightDelta) + " kg no período"}
                </Text>
              ) : (
                <Text style={styles.heroS}>Registre de novo para ver a curva.</Text>
              )}
            </View>
            {weightGoal ? (
              <View style={styles.goalBox}>
                <Text style={styles.heroK}>Meta</Text>
                <Text style={styles.goalN}>{fmtKg(weightGoal)}</Text>
                <Text style={styles.heroS}>
                  {Math.abs(weightNow - weightGoal) < 0.05
                    ? "Na meta"
                    : (weightNow > weightGoal ? "+" : "") + fmtKg(weightNow - weightGoal) + " kg da meta"}
                </Text>
              </View>
            ) : null}
          </View>
          {weightSeries.length > 1 ? <TrendChart values={weightSeries} color={colors.red} /> : null}
          <HapticPressable onPress={() => router.push("/measures")}>
            <Text style={styles.cardLink}>Atualizar medidas</Text>
          </HapticPressable>
        </View>
      ) : (
        <HapticPressable style={styles.card} onPress={() => router.push("/measures")}>
          <Text style={styles.heroS}>Ainda sem medições. Toque para registrar o peso e acompanhar a tendência aqui.</Text>
        </HapticPressable>
      )}

      <Text style={styles.section}>Melhores treinos</Text>
      {top.length ? top.map((h, i) => (
        <HapticPressable key={h.id || i} style={styles.rank} onPress={() => openSession(h.id)}>
          <Text style={styles.rankN}>{i + 1}</Text>
          <View style={styles.grow}>
            <Text style={styles.sessionName}>{h.name}</Text>
            <Text style={styles.sessionMeta}>{h.finishedAt ? new Date(h.finishedAt).toLocaleDateString("pt-BR") : ""}  ·  {h.durationMin || 0} min</Text>
          </View>
          <Text style={styles.rankVol}>{fmtVol(h.volumeKg)} kg</Text>
        </HapticPressable>
      )) : <Empty>Seus treinos com mais volume aparecem aqui.</Empty>}

      {recs.length ? (
        <>
          <Block
            title="Recordes por exercício"
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.prRow}>
            {recs.slice(0, 10).map((row) => {
              const best = Number(row.bestKg) || 0;
              const last = Number(row.lastKg) || 0;
              const atPr = best > 0 && last === best;
              const ratio = best > 0 ? Math.min(1, last / best) : 0;
              const ex = exerciseOf(row.exerciseId);
              return (
                <HapticPressable
                  key={row.exerciseId}
                  style={styles.prCard}
                  onPress={() => router.push("/exercise/" + encodeURIComponent(row.exerciseId))}
                >
                  <ExerciseThumb exercise={ex} size={52} showMuscle />
                  <Text style={styles.prName} numberOfLines={2}>{exerciseName(row)}</Text>
                  <Text style={styles.prN}>{best > 0 ? fmtKg(best) : (row.lastReps || "—")}</Text>
                  <Text style={styles.prU}>{best > 0 ? "kg" : "repetições"}</Text>
                  {atPr ? (
                    <View style={styles.prBadge}><Text style={styles.prBadgeT}>Recorde</Text></View>
                  ) : (
                    <>
                      <View style={styles.prBar}>
                        <View style={[styles.prFill, { width: Math.max(8, ratio * 100) + "%" }]} />
                      </View>
                      <Text style={styles.prLast}>último {fmtKg(last)} kg</Text>
                    </>
                  )}
                  {row.timesPerformed ? <Text style={styles.prTimes}>{row.timesPerformed}x</Text> : null}
                </HapticPressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}

      <Group style={styles.links}>
        <Cell title="Histórico completo" onPress={() => router.push("/history")} />
        <Cell title="Recuperação muscular" onPress={() => router.push("/recovery")} />
        <Cell last title="Medidas corporais" onPress={() => router.push("/measures")} />
      </Group>
    </Screen>
  );
}

function Stat({ n, l }) {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statL}>{l}</Text>
    </View>
  );
}

function Block({ title, hint }) {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  return (
    <View style={styles.block}>
      <Text style={styles.blockT}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

function TrendChart({ values, color }) {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  const [w, setW] = useState(0);
  const h = 88;
  const min = Math.min.apply(null, values);
  const max = Math.max.apply(null, values);
  const span = Math.max(0.4, max - min);
  const pad = 8;
  const pts = values.map((v, i) => {
    const x = pad + (i / Math.max(1, values.length - 1)) * Math.max(1, w - pad * 2);
    const y = pad + (1 - (v - min) / span) * (h - pad * 2);
    return x + "," + y;
  }).join(" ");
  const last = values[values.length - 1];
  const lastX = pad + Math.max(1, w - pad * 2);
  const lastY = pad + (1 - (last - min) / span) * (h - pad * 2);
  return (
    <View style={styles.trend} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && values.length > 1 ? (
        <Svg width={w} height={h}>
          <Polyline
            points={pts}
            fill="none"
            stroke={color}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <Circle cx={lastX} cy={lastY} r={4.5} fill={color} />
        </Svg>
      ) : null}
    </View>
  );
}

function styleFactory(c) {
  return {
  title: { color: c.text, fontSize: 34, fontWeight: "700", letterSpacing: -0.4, marginBottom: 14 },
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  nav: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" },
  month: { color: c.text, fontWeight: "700", fontSize: 16 },
  weekHead: { flexDirection: "row" },
  weekLbl: { flex: 1, textAlign: "center", color: c.muted, fontSize: 11, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 6, marginBottom: 8 },
  cell: { width: "14.28%", height: 40, alignItems: "center", justifyContent: "center" },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  dotOn: { backgroundColor: c.red },
  dotPick: { borderWidth: 2, borderColor: c.text },
  dotToday: { borderWidth: 1, borderColor: c.red },
  dayTxt: { color: c.muted2, fontWeight: "700", fontSize: 13 },
  dayTxtOn: { color: "#fff" },
  session: { flexDirection: "row", alignItems: "center", backgroundColor: c.surface, borderRadius: 16, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: "transparent" },
  sessionName: { color: c.text, fontWeight: "700" },
  sessionMeta: { color: c.muted, fontSize: 12, marginTop: 3 },
  grow: { flex: 1 },
  chips: { marginTop: 12 },
  stats: { flexDirection: "row", gap: 8, marginBottom: 8 },
  stat: { flex: 1, backgroundColor: c.surface, borderRadius: 14, paddingVertical: 14, alignItems: "center", borderWidth: 1, borderColor: "transparent" },
  statN: { color: c.text, fontWeight: "700", fontSize: 20 },
  statL: { color: c.muted, fontSize: 11, marginTop: 4, fontWeight: "700" },
  section: { color: c.text, fontSize: 20, fontWeight: "700", letterSpacing: -0.3, marginTop: 24, marginBottom: 10 },
  block: { marginTop: 28, marginBottom: 10 },
  blockT: { color: c.text, fontSize: 20, fontWeight: "700", letterSpacing: -0.3 },
  hint: { color: c.muted, fontSize: 13, lineHeight: 18 },
  chart: { flexDirection: "row", alignItems: "flex-end", height: 128, gap: 6, paddingHorizontal: 4 },
  barCol: { flex: 1, alignItems: "center" },
  barTrack: { height: 100, width: "100%", justifyContent: "flex-end", alignItems: "center" },
  bar: { width: "70%", maxWidth: 22, borderRadius: 6, backgroundColor: c.red },
  barLbl: { color: c.muted, fontSize: 9, marginTop: 6, fontWeight: "700" },
  insight: { flexDirection: "row", gap: 8, marginTop: 16 },
  insightK: { color: c.muted, fontSize: 13, fontWeight: "700" },
  insightV: { color: c.text, fontWeight: "700", fontSize: 18, marginTop: 4 },
  hero: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.surface, borderRadius: 18, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: "transparent" },
  heroK: { color: c.muted, fontSize: 13, fontWeight: "700" },
  heroT: { color: c.text, fontWeight: "700", fontSize: 20, marginTop: 2 },
  heroS: { color: c.muted, fontSize: 13, marginTop: 4, lineHeight: 18 },
  muscle: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  muscleTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 },
  muscleLbl: { color: c.text, fontWeight: "700", fontSize: 14 },
  muscleBar: { height: 10, backgroundColor: c.line, borderRadius: 6, overflow: "hidden" },
  muscleFill: { height: 10, backgroundColor: c.red, borderRadius: 6 },
  muscleVol: { color: c.muted2, fontSize: 12, fontWeight: "700" },
  muscleKg: { color: c.muted, width: 40, textAlign: "right", fontSize: 12, fontWeight: "700" },
  card: { backgroundColor: c.surface, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: "transparent" },
  weightHead: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  weightN: { color: c.text, fontWeight: "700", fontSize: 32, marginTop: 2 },
  weightDelta: { color: c.muted2, fontSize: 13, fontWeight: "700", marginTop: 4 },
  down: { color: c.green },
  up: { color: c.amber },
  goalBox: { alignItems: "flex-end" },
  goalN: { color: c.text, fontWeight: "700", fontSize: 22, marginTop: 2 },
  trend: { height: 88, marginTop: 8, marginBottom: 4 },
  cardLink: { color: c.red, fontWeight: "700", fontSize: 13, marginTop: 6 },
  prRow: { gap: 10, paddingRight: 8 },
  prCard: { width: 148, backgroundColor: c.surface, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: "transparent" },
  prName: { color: c.text, fontWeight: "700", fontSize: 13, marginTop: 10, minHeight: 34 },
  prN: { color: c.text, fontWeight: "700", fontSize: 28, marginTop: 4 },
  prU: { color: c.muted, fontSize: 11, fontWeight: "700", marginBottom: 8 },
  prBar: { height: 6, backgroundColor: c.line, borderRadius: 4, overflow: "hidden" },
  prFill: { height: 6, backgroundColor: c.red, borderRadius: 4 },
  prLast: { color: c.muted, fontSize: 11, fontWeight: "700", marginTop: 6 },
  prBadge: { alignSelf: "flex-start", backgroundColor: c.redSoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  prBadgeT: { color: c.red, fontWeight: "700", fontSize: 11 },
  prTimes: { position: "absolute", top: 12, right: 12, color: c.muted, fontSize: 11, fontWeight: "700" },
  rank: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  rankN: { color: c.muted, fontWeight: "700", width: 28 },
  rankVol: { color: c.text, fontWeight: "700" },
  links: { marginTop: 28 }
};
}
