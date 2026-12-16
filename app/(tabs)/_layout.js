import React from "react";
import { StyleSheet } from "react-native";
import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../src/theme.js";

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.bg,
          borderTopColor: colors.line,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 56 + insets.bottom,
          paddingTop: 4
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 10, fontWeight: "500" }
      }}
    >
      <Tabs.Screen name="home" options={{ title: "Plano", tabBarIcon: ic("calendar") }} />
      <Tabs.Screen name="workouts" options={{ title: "Treinos", tabBarIcon: ic("barbell") }} />
      <Tabs.Screen name="progress" options={{ title: "Progresso", tabBarIcon: ic("stats-chart") }} />
      <Tabs.Screen name="library" options={{ title: "Exercícios", tabBarIcon: ic("book") }} />
      <Tabs.Screen name="profile" options={{ title: "Perfil", tabBarIcon: ic("person") }} />
    </Tabs>
  );
}

// Ícone cheio na aba ativa, contorno nas outras.
function ic(name) {
  return ({ color, size, focused }) => <Ionicons name={focused ? name : name + "-outline"} size={size} color={color} />;
}
