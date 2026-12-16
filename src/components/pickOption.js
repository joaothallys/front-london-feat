import { ActionSheetIOS, Alert, Platform } from "react-native";

// Folha de opções do sistema. Substitui os botões que trocavam de valor a cada
// toque sem mostrar o que vinha depois. `options` é [[valor, rótulo], …].
export function pickOption({ title, options, value, onPick }) {
  const label = ([id, text]) => (id === value ? "✓ " + text : text);
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      { title, options: options.map(label).concat("Cancelar"), cancelButtonIndex: options.length },
      (i) => { if (i < options.length) onPick(options[i][0]); }
    );
    return;
  }
  Alert.alert(title, undefined, options.map((opt) => ({ text: label(opt), onPress: () => onPick(opt[0]) })));
}
