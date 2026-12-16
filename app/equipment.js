import React from "react";
import { Text, View } from "react-native";
import { EQUIPMENT_CATEGORIES } from "@shared/domain/locations.js";
import { api } from "@shared/api/client.js";
import { SessionService } from "@shared/services/account/SessionService.js";
import { Cell, Group, Screen, Section, TopBar } from "../src/components/ui.js";
import { useAppState } from "../src/state/AppState.js";
import { useTheme } from "../src/theme.js";

export default function Equipment() {
  const { colors } = useTheme();
  const { state, refresh } = useAppState();
  const loc = (state.locations || []).find((l) => l.id === state.activeLocationId) || (state.locations || [])[0];
  if (!loc) return <Screen><TopBar title="Equipamento" back /><Text style={{ color: colors.muted }}>Escolha um local de treino primeiro.</Text></Screen>;
  const enabled = new Set(loc.equipment || []);

  function save() {
    if (SessionService.hasToken() && loc.id) api.locations.equipment(loc.id, loc.equipment).catch(() => {});
    refresh();
  }

  return (
    <Screen>
      <TopBar title="Equipamentos" back="/locations" />
      <Text style={{ color: colors.muted, fontSize: 15 }}>{loc.name}</Text>
      {EQUIPMENT_CATEGORIES.map((cat) => (
        <View key={cat.id}>
          <Section>{cat.label}</Section>
          <Group>
            {cat.items.map((item, i) => (
              <Cell
                key={item.id}
                title={item.label}
                last={i === cat.items.length - 1}
                switchOn={enabled.has(item.id)}
                onSwitch={(on) => {
                  if (on) enabled.add(item.id);
                  else enabled.delete(item.id);
                  loc.equipment = Array.from(enabled);
                  save();
                }}
              />
            ))}
          </Group>
        </View>
      ))}
    </Screen>
  );
}
