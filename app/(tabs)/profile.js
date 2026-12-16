import React from "react";
import { Alert, Linking, Text, View } from "react-native";
import { router } from "expo-router";
import { SessionService } from "@shared/services/account/SessionService.js";
import { store } from "@shared/store/local-store.js";
import Constants from "expo-constants";
import { Cell, Group, Screen, Section, Title } from "../../src/components/ui.js";
import { useAppState } from "../../src/state/AppState.js";
import { useStyles } from "../../src/theme.js";

export default function Profile() {
  const styles = useStyles(styleFactory);
  const { state, refresh } = useAppState();
  const mins = (state.history || []).reduce((a, h) => a + (Number(h.duration) || 0), 0);
  const streak = weekStreak(state.history);
  function logout() {
    Alert.alert("Sair da conta?", "Seus treinos continuam salvos na sua conta.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Sair",
        style: "destructive",
        onPress: async () => {
          await SessionService.logout();
          store.resetUser();
          refresh();
          router.replace("/login");
        }
      }
    ]);
  }

  const name = state.profile.name || "Aluno";
  const version = Constants.expoConfig && Constants.expoConfig.version;

  return (
    <Screen>
      <Title>Perfil</Title>
      <View style={styles.head}>
        <View style={styles.avatar}>
          <Text style={styles.avatarTxt}>{name.trim().charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.grow}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          {publicEmail(state.profile.email) ? <Text style={styles.badge} numberOfLines={1}>{publicEmail(state.profile.email)}</Text> : null}
        </View>
      </View>
      <View style={styles.stats}>
        <Stat n={(state.history || []).length} l="Treinos" />
        <Stat n={streak} l={streak === 1 ? "Semana seguida" : "Semanas seguidas"} />
        <Stat n={fmtHours(mins)} l="Treinando" />
      </View>
      <Section>Seu treino</Section>
      <Group>
        <Cell title="Medidas corporais" onPress={() => router.push("/measures")} />
        <Cell title="Locais de treino" value={activePlace(state)} onPress={() => router.push("/locations")} />
        <Cell last title="Recuperação muscular" onPress={() => router.push("/recovery")} />
      </Group>
      <Section>App</Section>
      <Group>
        <Cell title="Ajustes" value={LEVELS[state.profile.level] || ""} onPress={() => router.push("/settings")} />
        <Cell last title="Ajuda e contato" onPress={() => Linking.openURL(SUPPORT_URL).catch(() => {})} />
      </Group>
      <Section>Conta</Section>
      <Group>
        <Cell last danger title="Sair da conta" onPress={logout} />
      </Group>
      {version ? <Text style={styles.version}>LumenFit {version}</Text> : null}
    </Screen>
  );
}

function activePlace(state) {
  const loc = (state.locations || []).find((row) => row.id === state.activeLocationId);
  return (loc && loc.name) || "";
}

const SUPPORT_URL = "https://suporte-lumen-fit.vercel.app";

const LEVELS = { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" };

function publicEmail(email) {
  const text = String(email || "");
  return /@signin\.londonfitness\.local$|^aluno@londonfitness\.com$/.test(text) ? "" : text;
}

function fmtHours(mins) {
  if (!mins) return "0h";
  if (mins < 60) return mins + "min";
  return Math.round(mins / 60) + "h";
}

function weekStart(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - x.getDay());
  return x.getTime();
}

// Semanas seguidas com pelo menos um treino, contando a atual ou a anterior.
function weekStreak(history) {
  const weeks = new Set((history || []).map((h) => weekStart(h.date)).filter((t) => !Number.isNaN(t)));
  const WEEK = 7 * 86400000;
  let cur = weekStart(Date.now());
  if (!weeks.has(cur)) cur -= WEEK;
  let n = 0;
  while (weeks.has(cur)) {
    n += 1;
    cur -= WEEK;
  }
  return n;
}

function Stat({ n, l }) {
  const styles = useStyles(styleFactory);
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statL}>{l}</Text>
    </View>
  );
}

function styleFactory(c) {
  return {
  head: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 12, marginBottom: 20 },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: c.surface3, alignItems: "center", justifyContent: "center" },
  avatarTxt: { color: c.text, fontSize: 24, fontWeight: "600" },
  grow: { flex: 1 },
  name: { color: c.text, fontSize: 22, fontWeight: "700" },
  badge: { color: c.muted, marginTop: 4, fontWeight: "600", fontSize: 13 },
  stats: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, backgroundColor: c.surface, borderRadius: 14, padding: 12, alignItems: "center" },
  statN: { color: c.text, fontWeight: "700", fontSize: 18 },
  statL: { color: c.muted, fontSize: 11, marginTop: 4, textAlign: "center" },
  version: { color: c.muted, fontSize: 13, textAlign: "center", marginTop: 20 }
};
}
