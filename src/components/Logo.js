import React from "react";
import Svg, { Polygon, Rect } from "react-native-svg";
import { useTheme } from "../theme.js";

// A marca em vetor, sem o quadrado preto do PNG: assenta em qualquer fundo.
export function LogoMark({ width = 96, color, tint }) {
  const { colors } = useTheme();
  const fill = color || colors.text;
  return (
    <Svg width={width} height={width * (736 / 788)} viewBox="118 120 788 736">
      <Rect x="119" y="438" width="50" height="125" rx="14" fill={fill} />
      <Rect x="190" y="377" width="63" height="248" rx="16" fill={fill} />
      <Rect x="273" y="328" width="76" height="344" rx="16" fill={fill} />
      <Rect x="675" y="328" width="76" height="344" rx="16" fill={fill} />
      <Rect x="771" y="377" width="63" height="248" rx="16" fill={fill} />
      <Rect x="855" y="438" width="50" height="125" rx="14" fill={fill} />
      <Polygon points="649,121 513,450 662,450 348,855 503,524 356,524" fill={tint || colors.accent} />
    </Svg>
  );
}
