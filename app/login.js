import React, { useEffect, useState } from "react";
import { Alert, Platform, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { SessionService } from "@shared/services/account/SessionService.js";
import { BiometricService } from "@shared/services/account/BiometricService.js";
import { useGoogleSignIn } from "@shared/services/account/GoogleAuthService.js";
import { signInWithApple } from "@shared/services/account/AppleAuthService.js";
import { isAuthCanceled, isExistingSocialAccount, passwordAuthMessage, socialAuthMessage } from "@shared/services/account/socialAuth.js";
import { isValidEmail, isValidName, isValidPhone, maskEmail, maskName, maskPhone } from "@shared/domain/masks.js";
import { applyGymChoice, LONDON_FIT_ID } from "@shared/domain/locations.js";
import { store } from "@shared/store/local-store.js";
import { LogoMark } from "../src/components/Logo.js";
import { Button, Field, Segmented } from "../src/components/ui.js";
import { HapticPressable } from "../src/components/HapticPressable.js";
import { useAppState } from "../src/state/AppState.js";
import { useStyles, useTheme } from "../src/theme.js";

export default function Login() {
  const { scheme } = useTheme();
  const styles = useStyles(styleFactory);
  const { state, refresh } = useAppState();
  const google = useGoogleSignIn();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(state.profile.email && state.profile.email.indexOf("londonfitness.com") < 0 ? state.profile.email : "");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [gymId, setGymId] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState("");
  const [faceLabel, setFaceLabel] = useState("Face ID");
  const isReg = mode === "register";
  const locked = !!busy;
  const showApple = Platform.OS === "ios";

  async function afterAuth(json, chosenGym) {
    if (isExistingSocialAccount(json)) {
      setMode("login");
      setToast("Você já tem uma conta. Entrando…");
      await new Promise((ok) => setTimeout(ok, 900));
    }
    await SessionService.hydrate(state);
    if (chosenGym !== undefined) applyGymChoice(state, chosenGym);
    store.login({ userId: state.session && state.session.userId });
    refresh();
    const done = !!(state.onboardingDone || (json && json.data && json.data.onboardingDone));
    router.replace(done ? "/(tabs)/home" : "/onboarding");
  }

  useEffect(() => {
    let live = true;
    (async () => {
      const label = await BiometricService.label();
      if (!live) return;
      setFaceLabel(label);
      const can = await BiometricService.canUse();
      const on = await BiometricService.isEnabled();
      const canResume = await BiometricService.canResume();
      if (!live || !can || !on || !canResume) return;
      if (!BiometricService.consumeAutoLogin()) return;
      setBusy("face");
      try {
        const ok = await SessionService.unlockWithBiometrics("Entrar no LumenFit com " + label);
        if (!live || !ok) return;
        await afterAuth();
      } catch (err) {
        if (live) setError(passwordAuthMessage(err));
      } finally {
        if (live) setBusy("");
      }
    })();
    return () => { live = false; };
  }, []);

  async function submit() {
    setError("");
    if (isReg && !isValidName(name)) {
      setError("Informe seu nome.");
      return;
    }
    if (!email.trim() || !password) {
      setError("Informe e-mail e senha.");
      return;
    }
    if (isReg && !isValidEmail(email)) {
      setError("Informe um e-mail válido.");
      return;
    }
    if (isReg && password.length < 6) {
      setError("A senha precisa ter no mínimo 6 caracteres.");
      return;
    }
    if (isReg && phone && !isValidPhone(phone)) {
      setError("Informe um telefone válido com DDD.");
      return;
    }
    setBusy("email");
    try {
      if (isReg) {
        await SessionService.register({
          email: email.trim(),
          password,
          name: name.trim(),
          phone: phone.replace(/\D/g, ""),
          gymUnitId: gymId || undefined,
          gymName: gymId === LONDON_FIT_ID ? "Academia London Fit" : undefined
        });
      } else {
        await SessionService.login(email.trim(), password);
      }
      await SessionService.hydrate(state);
      if (isReg) applyGymChoice(state, gymId);
      store.login({ userId: state.session && state.session.userId });
      refresh();
      const go = () => router.replace(state.onboardingDone ? "/(tabs)/home" : "/onboarding");
      if (await BiometricService.isEnabled()) {
        go();
        return;
      }
      if (await BiometricService.canUse()) {
        const label = faceLabel || (await BiometricService.label());
        Alert.alert("Desbloqueio com " + label, "Quer abrir o LumenFit com " + label + " da próxima vez?", [
          { text: "Agora não", onPress: go },
          {
            text: "Ativar",
            onPress: async () => {
              await BiometricService.enable();
              go();
            }
          }
        ]);
        return;
      }
      go();
    } catch (err) {
      if (isReg && err && err.status === 409) setMode("login");
      setError(passwordAuthMessage(err));
    } finally {
      setBusy("");
    }
  }

  async function onGoogle() {
    if (locked || !google.ready) return;
    setError("");
    setBusy("google");
    try {
      const tokens = await google.signIn();
      const json = await SessionService.loginWithGoogle(tokens);
      await afterAuth(json, isReg ? gymId : undefined);
    } catch (err) {
      if (!isAuthCanceled(err)) setError(socialAuthMessage(err));
    } finally {
      setBusy("");
    }
  }

  async function onApple() {
    if (locked) return;
    setError("");
    setBusy("apple");
    try {
      const payload = await signInWithApple();
      const json = await SessionService.loginWithApple(payload);
      await afterAuth(json, isReg ? gymId : undefined);
    } catch (err) {
      if (!isAuthCanceled(err)) setError(socialAuthMessage(err));
    } finally {
      setBusy("");
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
          <View style={styles.center}>
            <View style={styles.logo}><LogoMark width={84} /></View>
            <Text style={styles.h}>{isReg ? "Criar conta" : "Entrar"}</Text>
            <Text style={styles.muted}>{isReg ? "Leva menos de um minuto" : "Bom ter você de volta"}</Text>
          </View>

          <Segmented
            options={[["login", "Entrar"], ["register", "Criar conta"]]}
            value={mode}
            onChange={(next) => { setMode(next); setError(""); }}
          />

          {isReg ? <Field label="Nome" value={name} onChangeText={(v) => setName(maskName(v))} autoCapitalize="words" placeholder="Seu nome" /> : null}
          <Field label="E-mail" value={email} onChangeText={(v) => setEmail(isReg ? maskEmail(v) : v)} keyboardType="email-address" placeholder="seu@email.com" autoComplete="email" autoCorrect={false} />
          <Field label="Senha" value={password} onChangeText={setPassword} secureTextEntry placeholder={isReg ? "Mínimo 6 caracteres" : "Sua senha"} autoComplete={isReg ? "new-password" : "password"} returnKeyType={isReg ? "next" : "go"} onSubmitEditing={isReg ? undefined : submit} />
          {isReg ? <Field label="Telefone (opcional)" value={phone} onChangeText={(v) => setPhone(maskPhone(v))} keyboardType="phone-pad" placeholder="(11) 99999-9999" /> : null}
          {isReg ? (
            <View style={styles.gymBlock}>
              <Text style={styles.gymLabel}>Academia</Text>
              <Text style={styles.gymHint}>Opcional. Dá para mudar depois em Locais de treino.</Text>
              <View style={styles.gymRow}>
                <HapticPressable
                  style={[styles.gymCard, !gymId && styles.gymCardOn]}
                  onPress={() => setGymId("")}
                >
                  <Text style={[styles.gymTitle, !gymId && styles.gymTitleOn]}>Nenhuma</Text>
                  <Text style={styles.gymSub}>Sem academia específica</Text>
                </HapticPressable>
                <HapticPressable
                  style={[styles.gymCard, gymId === LONDON_FIT_ID && styles.gymCardOn]}
                  onPress={() => setGymId(LONDON_FIT_ID)}
                >
                  <Text style={[styles.gymTitle, gymId === LONDON_FIT_ID && styles.gymTitleOn]}>London Fit</Text>
                  <Text style={styles.gymSub}>Treino nesta academia</Text>
                </HapticPressable>
              </View>
            </View>
          ) : null}
          {error ? <Text style={styles.err}>{error}</Text> : null}
          <Button label={busy === "email" ? "Aguarde…" : (isReg ? "Criar conta" : "Entrar")} onPress={submit} disabled={locked} />

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerTxt}>ou</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={[styles.socialStack]}>
            <HapticPressable
              style={[styles.social, styles.google, styles.socialFull, (locked || !google.ready) && styles.socialOff]}
              disabled={locked || !google.ready}
              onPress={onGoogle}
            >
              <Ionicons name="logo-google" size={18} color="#1f1f1f" />
              <Text style={styles.googleTxt}>{busy === "google" ? "Aguarde…" : "Continuar com Google"}</Text>
            </HapticPressable>

            {showApple ? (
              <HapticPressable
                style={[
                  styles.social,
                  styles.socialFull,
                  scheme === "light" ? styles.appleLight : styles.appleDark,
                  locked && styles.socialOff
                ]}
                disabled={locked}
                onPress={onApple}
              >
                <Ionicons name="logo-apple" size={20} color={scheme === "light" ? "#ffffff" : "#1f1f1f"} />
                <Text style={scheme === "light" ? styles.appleTxtLight : styles.appleTxtDark}>
                  {busy === "apple" ? "Aguarde…" : "Continuar com a Apple"}
                </Text>
              </HapticPressable>
            ) : null}
          </View>
      </ScrollView>
      {toast ? (
        <View pointerEvents="none" style={styles.toastWrap}>
          <View style={styles.toast}>
            <Text style={styles.toastTxt}>{toast}</Text>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function styleFactory(c) {
  return {
  safe: { flex: 1, backgroundColor: c.bg },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 },
  center: { alignItems: "center", marginTop: 8, marginBottom: 20 },
  logo: { marginBottom: 20, marginTop: 12 },
  h: { color: c.text, fontSize: 26, fontWeight: "700" },
  muted: { color: c.muted, marginTop: 6, textAlign: "center" },
  err: { color: c.danger, marginBottom: 10, fontSize: 13 },
  gymBlock: { marginBottom: 14 },
  gymLabel: { color: c.muted, fontSize: 12, fontWeight: "600", marginBottom: 6 },
  gymHint: { color: c.muted, fontSize: 12, lineHeight: 17, marginBottom: 10 },
  gymRow: { flexDirection: "row", gap: 8 },
  gymCard: { flex: 1, backgroundColor: c.surface, borderWidth: 1, borderColor: "transparent", borderRadius: 14, padding: 12 },
  gymCardOn: { borderColor: c.red, backgroundColor: c.redSoft },
  gymTitle: { color: c.text, fontWeight: "700", fontSize: 15 },
  gymTitleOn: { color: c.text },
  gymSub: { color: c.muted, fontSize: 12, marginTop: 4, lineHeight: 16 },
  divider: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 18, marginBottom: 8 },
  dividerLine: { flex: 1, height: 1, backgroundColor: c.line },
  dividerTxt: { color: c.muted, fontSize: 12, fontWeight: "700" },
  socialStack: { gap: 10, marginTop: 8 },
  social: { height: 52, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  socialFull: { alignSelf: "stretch" },
  socialOff: { opacity: 0.5 },
  google: { backgroundColor: "#ffffff", borderWidth: 1, borderColor: "#ffffff" },
  googleTxt: { color: "#1f1f1f", fontWeight: "600", fontSize: 16 },
  appleDark: { backgroundColor: "#ffffff" },
  appleLight: { backgroundColor: "#000000" },
  appleTxtDark: { color: "#1f1f1f", fontWeight: "600", fontSize: 16 },
  appleTxtLight: { color: "#ffffff", fontWeight: "600", fontSize: 16 },
  toastWrap: { position: "absolute", left: 16, right: 16, bottom: 28, alignItems: "center" },
  toast: { backgroundColor: c.surface3, borderWidth: 1, borderColor: "transparent", borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, maxWidth: 360 },
  toastTxt: { color: c.text, fontWeight: "700", fontSize: 14, textAlign: "center" }
};
}
