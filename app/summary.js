import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Linking, NativeModules, Platform, ScrollView, Share, Text, TurboModuleRegistry, View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { SafeAreaView } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { runOnJS } from "react-native-reanimated";
import * as Sharing from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { api, unwrap } from "@shared/api/client.js";
import { store } from "@shared/store/local-store.js";
import { HapticPressable } from "../src/components/HapticPressable.js";
import { presentSummary } from "../src/session/presentSummary.js";
import { CARD_H, CARD_W, ShareCard, TEMPLATES } from "../src/components/workout/ShareCard.js";
import { FACEBOOK_APP_ID, INSTAGRAM_HANDLE, resolveStoreUrl } from "../src/config.js";
import { createShareLink, shareUrl } from "../src/session/shareLink.js";
import { SessionService } from "@shared/services/account/SessionService.js";
import { useAppState } from "../src/state/AppState.js";
import { useLive } from "../src/state/LiveSession.js";
import { keepWorkoutPhoto, pickWorkoutPhoto } from "../src/workout/pickPhoto.js";
import { fmtDuration, fmtInt } from "../src/workout/stats.js";
import { useStyles, useTheme } from "../src/theme.js";

function cancelled(err) {
  const msg = String((err && err.message) || "");
  return msg.indexOf("User did not share") >= 0 || msg.indexOf("cancel") >= 0;
}

// O react-native-share exige o módulo nativo já no import. Num binário antigo
// (dev client ou build feito antes da lib entrar) isso derrubaria a tela toda,
// então só carregamos a lib quando o módulo existe; senão fica a folha do iOS.
function nativeShare() {
  const present = TurboModuleRegistry.get("RNShare") || NativeModules.RNShare;
  if (!present) return null;
  try {
    return require("react-native-share").default;
  } catch (err) {
    return null;
  }
}

function one(value) {
  return Array.isArray(value) ? value[0] : value;
}

export default function Summary() {
  const { colors } = useTheme();
  const styles = useStyles(styleFactory);
  const win = useWindowDimensions();
  const params = useLocalSearchParams();
  const historyId = String(one(params.history) || "");
  const { summary, setSummary } = useLive();
  const { state, refresh } = useAppState();
  const exportRef = useRef(null);
  const matches = !historyId || (summary && String(summary.id) === historyId);
  const [photo, setPhoto] = useState(() => (matches && summary && summary.photo) || null);
  const [tpl, setTpl] = useState(0);
  const [busy, setBusy] = useState("");
  const [missing, setMissing] = useState(false);

  // Prévia: o mesmo card de 360×640, só que em escala.
  const previewH = Math.min(win.height * 0.5, (win.width - 72) * (CARD_H / CARD_W));
  const scale = previewH / CARD_H;
  const previewW = CARD_W * scale;

  const stats = useMemo(() => {
    if (!summary) return null;
    return {
      name: summary.name,
      date: summary.date,
      duration: summary.duration,
      calories: summary.calories,
      volume: summary.volume,
      reps: summary.totalReps || 0,
      sets: summary.sets || 0,
      exerciseCount: summary.exercises,
      muscleLabels: summary.muscles || [],
      lines: summary.lines || []
    };
  }, [summary]);

  const count = ((state.history || []).length) || 1;
  const template = TEMPLATES[tpl] || TEMPLATES[0];
  const replay = !!historyId;

  // Quando o treino aberto muda, a foto passa a ser a dele.
  const shownId = matches && summary ? summary.id : null;
  const [photoFor, setPhotoFor] = useState(shownId);
  if (photoFor !== shownId) {
    setPhotoFor(shownId);
    setPhoto((summary && summary.photo) || null);
  }

  useEffect(() => {
    if (!historyId) return undefined;
    let cancelled = false;
    (async () => {
      const local = (store.get().history || []).find((row) => String(row.id) === historyId) || null;
      if (local) setSummary(presentSummary(local, null));
      let remote = null;
      try {
        remote = unwrap(await api.history.get(historyId));
      } catch (err) {
        remote = null;
      }
      if (cancelled) return;
      if (!local && !remote) {
        setMissing(true);
        return;
      }
      setSummary(presentSummary(local, remote));
    })();
    return () => { cancelled = true; };
  }, [historyId, setSummary]);

  function cycleTpl(dir) {
    setTpl((n) => (n + dir + TEMPLATES.length) % TEMPLATES.length);
  }

  const swipe = Gesture.Pan().activeOffsetX([-20, 20]).onEnd((e) => {
    if (e.translationX < -36) runOnJS(cycleTpl)(1);
    else if (e.translationX > 36) runOnJS(cycleTpl)(-1);
  });

  function done() {
    refresh();
    if (replay) {
      router.back();
      return;
    }
    router.replace("/(tabs)/home");
  }

  function savePhoto(next) {
    setPhoto(next);
    if (!summary) return;
    const S = store.get();
    S.history = (S.history || []).map((row) => (row.id === summary.id ? Object.assign({}, row, { photo: next }) : row));
    store.persist();
    setSummary(Object.assign({}, summary, { photo: next }));
  }

  async function pick(source) {
    const uri = await pickWorkoutPhoto(source);
    if (uri) savePhoto(await keepWorkoutPhoto(uri));
  }

  function choosePhoto() {
    const buttons = [
      { text: "Tirar foto", onPress: () => pick("camera") },
      { text: "Escolher da galeria", onPress: () => pick("gallery") }
    ];
    if (photo) buttons.push({ text: "Remover foto", style: "destructive", onPress: () => savePhoto(null) });
    buttons.push({ text: "Cancelar", style: "cancel" });
    Alert.alert(photo ? "Trocar foto" : "Foto de fundo", "A foto fica atrás dos números do treino.", buttons);
  }

  async function capture() {
    if (!exportRef.current) return null;
    try {
      return await captureRef(exportRef.current, {
        format: "png",
        quality: 1,
        result: "tmpfile",
        width: 1080,
        height: 1920
      });
    } catch (err) {
      return null;
    }
  }

  function shareText(link) {
    const parts = [
      "Treino concluído no LumenFit",
      stats ? stats.name + " · " + fmtDuration(stats.duration) + " · " + fmtInt(stats.volume) + " kg" : "",
      link ? "Veja o treino completo: " + link : "Baixe o app: " + resolveStoreUrl()
    ];
    return parts.filter(Boolean).join("\n");
  }

  // Salva o treino feito na API (uma vez só) e devolve o link <site>/t/<id>.
  async function workoutLink() {
    if (summary.shareId) return shareUrl(summary.shareId);
    if (!SessionService.hasToken() || !(summary.shareItems || []).length) return null;
    try {
      const { id, url } = await createShareLink({
        name: summary.name,
        author: ((state.profile && state.profile.name) || "").split(" ")[0],
        items: summary.shareItems,
        finishedAt: summary.date,
        durationMin: summary.duration,
        volumeKg: summary.volume
      });
      const S = store.get();
      S.history = (S.history || []).map((row) => (row.id === summary.id ? Object.assign({}, row, { shareId: id }) : row));
      store.persist();
      setSummary(Object.assign({}, summary, { shareId: id, photo }));
      return url;
    } catch (err) {
      return null;
    }
  }

  async function run(kind, task) {
    if (busy) return;
    setBusy(kind);
    try {
      const uri = await capture();
      if (!uri) {
        Alert.alert("Não deu para gerar a imagem", "Tente de novo.");
        return;
      }
      await task(uri);
    } catch (err) {
      if (!cancelled(err)) Alert.alert("Não deu certo", "Tente de novo.");
    } finally {
      setBusy("");
    }
  }

  // Abre o editor de Stories do Instagram com a imagem já como fundo. A
  // extensão do Instagram na folha do iOS não consegue abrir o app sozinha
  // (escolher Stories/Reels ali não faz nada), por isso ela fica só de reserva.
  const postStory = () => run("story", async (uri) => {
    const RNShare = Platform.OS === "ios" && FACEBOOK_APP_ID ? nativeShare() : null;
    if (RNShare && (await Linking.canOpenURL("instagram-stories://share"))) {
      await RNShare.shareSingle({
        social: RNShare.Social.INSTAGRAM_STORIES,
        appId: FACEBOOK_APP_ID,
        backgroundImage: uri,
        backgroundTopColor: "#000000",
        backgroundBottomColor: "#000000"
      });
      return;
    }
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: "Postar nos Stories" });
    } else {
      await Share.share({ url: uri });
    }
  });

  // Imagem + link da página do treino (WhatsApp, Mensagens…).
  const send = () => run("send", async (uri) => {
    const link = await workoutLink();
    await Share.share({ url: uri, message: shareText(link) });
  });

  const saveToGallery = () => run("save", async (uri) => {
    let MediaLibrary = null;
    try {
      MediaLibrary = require("expo-media-library/legacy");
    } catch (err) {
      MediaLibrary = null;
    }
    try {
      if (!MediaLibrary) throw new Error("unavailable");
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm || !perm.granted) {
        Alert.alert("Permissão necessária", "Libere o acesso às fotos para salvar a imagem.", [
          { text: "Agora não", style: "cancel" },
          { text: "Abrir Ajustes", onPress: () => Linking.openSettings() }
        ]);
        return;
      }
      await MediaLibrary.saveToLibraryAsync(uri);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert("Salvo na galeria", "A imagem do treino está no app Fotos.");
    } catch (err) {
      // Build sem o módulo nativo: cai na folha do iOS, que tem "Salvar imagem".
      await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png" });
    }
  });

  if (!matches || !summary || !stats) {
    return (
      <SafeAreaView style={[styles.safe, styles.empty]}>
        <Text style={styles.emptyTxt}>{missing ? "Não foi possível abrir este treino." : "Abrindo o treino…"}</Text>
        {missing ? (
          <HapticPressable onPress={done} style={styles.primary}>
            <Text style={styles.primaryTxt}>Voltar</Text>
          </HapticPressable>
        ) : null}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.kicker}>{replay ? "Compartilhar" : count === 1 ? "Seu primeiro treino" : "Seu " + count + "º treino"}</Text>
          <Text style={styles.title} numberOfLines={1}>{replay ? stats.name : "Treino concluído"}</Text>
        </View>
        <HapticPressable onPress={done} hitSlop={10} style={styles.doneBtn} accessibilityLabel={replay ? "Fechar" : "Pronto"}>
          <Text style={styles.doneTxt}>{replay ? "Fechar" : "Pronto"}</Text>
        </HapticPressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <GestureDetector gesture={swipe}>
          <View style={[styles.preview, { width: previewW, height: previewH }]}>
            <View style={{ width: CARD_W, height: CARD_H, transform: [{ scale }], transformOrigin: "top left" }}>
              <ShareCard photo={photo} stats={stats} template={template.id} />
            </View>
            <HapticPressable style={styles.photoBtn} onPress={choosePhoto} accessibilityLabel={photo ? "Trocar foto" : "Adicionar foto"}>
              <Ionicons name={photo ? "camera-reverse" : "camera"} size={16} color="#fff" />
              <Text style={styles.photoTxt}>{photo ? "Trocar foto" : "Adicionar foto"}</Text>
            </HapticPressable>
          </View>
        </GestureDetector>

        <View style={styles.chips}>
          {TEMPLATES.map((row, i) => (
            <HapticPressable
              key={row.id}
              onPress={() => setTpl(i)}
              style={[styles.chip, i === tpl && styles.chipOn]}
              accessibilityState={{ selected: i === tpl }}
            >
              <Text style={[styles.chipTxt, i === tpl && styles.chipTxtOn]}>{row.label}</Text>
            </HapticPressable>
          ))}
        </View>

        {INSTAGRAM_HANDLE ? (
          <Text style={styles.hint}>
            Marque <Text style={styles.hintStrong}>@{INSTAGRAM_HANDLE}</Text> para aparecer no nosso perfil
          </Text>
        ) : null}

        {summary.pendingSync ? (
          <View style={styles.offline}>
            <Ionicons name="cloud-offline-outline" size={16} color={colors.amber} />
            <Text style={styles.offlineTxt}>Sem conexão: o treino ficou salvo no aparelho e sobe sozinho quando a internet voltar.</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.actions}>
        <HapticPressable style={styles.primary} onPress={postStory} disabled={!!busy}>
          <Ionicons name="logo-instagram" size={20} color="#fff" />
          <Text style={styles.primaryTxt}>{busy === "story" ? "Gerando…" : "Postar nos Stories"}</Text>
        </HapticPressable>
        <View style={styles.row}>
          <HapticPressable style={styles.secondary} onPress={saveToGallery} disabled={!!busy}>
            <Ionicons name="download-outline" size={18} color={colors.text} />
            <Text style={styles.secondaryTxt}>{busy === "save" ? "Salvando…" : "Salvar imagem"}</Text>
          </HapticPressable>
          <HapticPressable style={styles.secondary} onPress={send} disabled={!!busy}>
            <Ionicons name="paper-plane-outline" size={18} color={colors.text} />
            <Text style={styles.secondaryTxt}>{busy === "send" ? "Gerando link…" : "Enviar link"}</Text>
          </HapticPressable>
        </View>
      </View>

      {/* Cópia fora da tela, em tamanho real, usada para gerar a imagem 1080×1920. */}
      <View style={styles.export} pointerEvents="none" collapsable={false}>
        <ShareCard ref={exportRef} photo={photo} stats={stats} template={template.id} />
      </View>
    </SafeAreaView>
  );
}

function styleFactory(c) {
  return {
    safe: { flex: 1, backgroundColor: c.bg },
    empty: { alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 16 },
    emptyTxt: { color: c.muted2, fontSize: 15 },
    head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
    headText: { flex: 1 },
    kicker: { color: c.muted, fontWeight: "500", fontSize: 15 },
    title: { color: c.text, fontWeight: "700", fontSize: 24, marginTop: 2 },
    doneBtn: { paddingHorizontal: 14, height: 36, borderRadius: 18, backgroundColor: c.surface, borderWidth: 1, borderColor: "transparent", alignItems: "center", justifyContent: "center" },
    doneTxt: { color: c.text, fontWeight: "700", fontSize: 14 },
    scroll: { alignItems: "center", paddingHorizontal: 20, paddingBottom: 12 },
    preview: {
      borderRadius: 22,
      overflow: "hidden",
      backgroundColor: "#050505",
      borderWidth: 1,
      borderColor: c.line
    },
    photoBtn: {
      position: "absolute",
      top: 12,
      right: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      height: 34,
      borderRadius: 17,
      backgroundColor: "rgba(0,0,0,0.6)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.18)"
    },
    photoTxt: { color: "#fff", fontWeight: "700", fontSize: 12 },
    chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 16 },
    chip: { paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: c.surface, borderWidth: 1, borderColor: "transparent", alignItems: "center", justifyContent: "center" },
    chipOn: { backgroundColor: c.text },
    chipTxt: { color: c.muted2, fontWeight: "700", fontSize: 13 },
    chipTxtOn: { color: c.bg },
    hint: { color: c.muted, textAlign: "center", fontSize: 13, marginTop: 14 },
    hintStrong: { color: c.text, fontWeight: "700" },
    offline: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.surface, borderRadius: 12, padding: 10, marginTop: 14, borderWidth: 1, borderColor: "transparent", alignSelf: "stretch" },
    offlineTxt: { flex: 1, color: c.muted2, fontSize: 12, lineHeight: 17 },
    actions: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8, gap: 10, },
    primary: { height: 52, borderRadius: 16, backgroundColor: c.red, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, alignSelf: "stretch" },
    primaryTxt: { color: "#fff", fontWeight: "700", fontSize: 16 },
    row: { flexDirection: "row", gap: 10 },
    secondary: { flex: 1, height: 48, borderRadius: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: "transparent", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    secondaryTxt: { color: c.text, fontWeight: "700", fontSize: 14 },
    export: { position: "absolute", left: -CARD_W * 3, top: 0, width: CARD_W, height: CARD_H }
  };
}
