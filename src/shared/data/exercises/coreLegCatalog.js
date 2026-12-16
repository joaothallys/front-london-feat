import { buildRow } from "./catalogBuilder.js";

// Quadríceps, glúteos, adutores, abdutores, abdômen, oblíquos e antebraços.
// Os ids que o backend usa ao montar planos (leg-press-45, hip-thrust-barra…)
// são os mesmos aqui, para o exercício abrir com nome, GIF e instruções.
const EQUIPMENT = {
  barra: "Barra",
  halteres: "Halteres",
  maquina: "Máquina",
  polia: "Polia",
  smith: "Smith",
  kettlebell: "Kettlebell",
  elastico: "Elástico",
  "peso-corporal": "Peso corporal"
};

const MOVES = {
  squat: {
    steps: ["Pés na largura dos ombros, pontas levemente para fora.", "Desça empurrando o quadril para trás, com o tronco firme.", "Suba empurrando o chão com o pé inteiro."],
    tips: ["Os joelhos acompanham a direção dos pés."],
    errors: ["Tirar o calcanhar do chão.", "Deixar os joelhos caírem para dentro."]
  },
  lunge: {
    steps: ["Dê um passo e mantenha o tronco ereto.", "Desça até o joelho de trás chegar perto do chão.", "Volte empurrando com o pé da frente."],
    tips: ["Faça todas as repetições de um lado antes de trocar, se perder o equilíbrio."],
    errors: ["Passo curto demais.", "Inclinar o tronco para a frente."]
  },
  press: {
    steps: ["Apoie as costas e o quadril no banco e os pés na plataforma.", "Desça a plataforma com controle.", "Empurre até quase estender os joelhos."],
    tips: ["Não trave os joelhos no fim do movimento."],
    errors: ["Tirar o quadril do banco.", "Descer rápido demais."]
  },
  extension: {
    steps: ["Alinhe o joelho com o eixo da máquina.", "Estenda as pernas e segure um segundo no topo.", "Volte devagar, sem soltar o peso."],
    tips: ["O quadril fica encostado no banco o tempo todo."],
    errors: ["Usar impulso para subir."]
  },
  hinge: {
    steps: ["Pés firmes, coluna neutra e carga perto do corpo.", "Leve o quadril para trás até sentir a parte de trás da coxa.", "Suba estendendo o quadril e contraindo o glúteo."],
    tips: ["O movimento vem do quadril, não da lombar."],
    errors: ["Arredondar as costas."]
  },
  bridge: {
    steps: ["Apoie as costas e deixe os pés firmes.", "Suba o quadril até alinhar com o tronco.", "Segure um segundo e desça com controle."],
    tips: ["Contraia o glúteo no topo, sem arquear a lombar."],
    errors: ["Empurrar com a lombar no lugar do quadril."]
  },
  side: {
    steps: ["Firme o tronco antes de começar.", "Faça o movimento só com a perna, até onde der para controlar.", "Volte devagar à posição inicial."],
    tips: ["Segure um segundo no ponto de maior contração."],
    errors: ["Balançar o corpo para ganhar impulso."]
  },
  crunch: {
    steps: ["Apoie a lombar e contraia o abdômen.", "Aproxime as costelas do quadril, soltando o ar.", "Volte devagar, sem relaxar no fim."],
    tips: ["O pescoço fica solto; quem puxa é o abdômen."],
    errors: ["Puxar a cabeça com as mãos."]
  },
  raise: {
    steps: ["Segure firme e estabilize o tronco.", "Suba as pernas contraindo o abdômen.", "Desça devagar, sem balançar."],
    tips: ["Dobre os joelhos para deixar mais leve."],
    errors: ["Usar o balanço do corpo."]
  },
  hold: {
    steps: ["Alinhe cabeça, quadril e calcanhares.", "Contraia abdômen e glúteos.", "Mantenha a posição respirando normalmente."],
    tips: ["Pare quando o quadril começar a cair."],
    errors: ["Deixar o quadril cair ou subir demais."]
  },
  twist: {
    steps: ["Firme o quadril e contraia o abdômen.", "Gire o tronco para um lado com controle.", "Volte ao centro e repita para o outro."],
    tips: ["Quem gira é o tronco, não só os braços."],
    errors: ["Fazer rápido e perder o controle."]
  },
  wrist: {
    steps: ["Apoie os antebraços e deixe os punhos livres.", "Suba a carga movendo só os punhos.", "Desça devagar até alongar."],
    tips: ["Use pouca carga e amplitude completa."],
    errors: ["Mexer o cotovelo para ajudar."]
  }
};

const ROWS = [
  ["quadriceps", "agachamento-livre-barra", "Agachamento Livre com Barra", "barbell full squat", "qXTaZnJ", "barra", "intermediario", "squat", "composto"],
  ["quadriceps", "leg-press-45", "Leg Press 45°", "sled 45° leg press", "10Z2DXU", "maquina", "iniciante", "press", "composto"],
  ["quadriceps", "cadeira-extensora", "Cadeira Extensora", "lever leg extension", "my33uHU", "maquina", "iniciante", "extension"],
  ["quadriceps", "agachamento-hack", "Agachamento Hack", "sled hack squat", "Qa55kX1", "maquina", "intermediario", "squat", "composto"],
  ["quadriceps", "afundo-halteres", "Afundo com Halteres", "dumbbell lunge", "RRWFUcw", "halteres", "iniciante", "lunge", "composto"],
  ["quadriceps", "agachamento-goblet", "Agachamento Goblet", "dumbbell goblet squat", "yn8yg1r", "halteres", "iniciante", "squat", "composto"],
  ["quadriceps", "agachamento-smith", "Agachamento no Smith", "smith chair squat", "Gu2rNJd", "smith", "iniciante", "squat", "composto"],
  ["quadriceps", "agachamento-halteres", "Agachamento com Halteres", "dumbbell squat", "HsvHqgf", "halteres", "iniciante", "squat", "composto"],
  ["quadriceps", "agachamento-frontal-barra", "Agachamento Frontal com Barra", "barbell front squat", "zG0zs85", "barra", "avancado", "squat", "composto"],
  ["quadriceps", "afundo-barra", "Afundo com Barra", "barbell lunge", "t8iSghb", "barra", "intermediario", "lunge", "composto"],
  ["quadriceps", "afundo-reverso-halteres", "Afundo Reverso com Halteres", "dumbbell rear lunge", "SSsBDwB", "halteres", "iniciante", "lunge", "composto"],
  ["quadriceps", "leg-press-unilateral", "Leg Press Horizontal Unilateral", "lever horizontal one leg press", "9KU9TYF", "maquina", "intermediario", "press", "composto"],
  ["quadriceps", "subida-banco-halteres", "Subida no Banco com Halteres", "dumbbell step-up", "aXtJhlg", "halteres", "iniciante", "lunge", "composto"],
  ["quadriceps", "agachamento-bulgaro-smith", "Agachamento Búlgaro no Smith", "smith single leg split squat", "wWFspEi", "smith", "intermediario", "lunge", "composto"],
  ["quadriceps", "agachamento-salto", "Agachamento com Salto", "jump squat", "LIlE5Tn", "peso-corporal", "intermediario", "squat", "composto"],
  ["quadriceps", "agachamento-sissy", "Agachamento Sissy", "sissy squat", "xdYPUtE", "peso-corporal", "avancado", "squat"],

  ["gluteos", "hip-thrust-barra", "Hip Thrust com Barra", "barbell glute bridge two legs on bench (male)", "qg2PGl6", "barra", "intermediario", "bridge", "composto"],
  ["gluteos", "elevacao-pelvica", "Elevação Pélvica", "glute bridge two legs on bench (male)", "aWedzZX", "peso-corporal", "iniciante", "bridge"],
  ["gluteos", "coice-gluteo-polia", "Coice de Glúteo na Polia", "cable standing hip extension", "Kpajagk", "polia", "iniciante", "side"],
  ["gluteos", "afundo-bulgaro-halteres", "Afundo Búlgaro com Halteres", "dumbbell single leg split squat", "qx4fgX7", "halteres", "intermediario", "lunge", "composto"],
  ["gluteos", "pull-through-polia", "Extensão de Quadril na Polia com Corda", "cable pull through (with rope)", "OM46QHm", "polia", "iniciante", "hinge", "composto"],
  ["gluteos", "terra-sumo-barra", "Levantamento Terra Sumô", "barbell sumo deadlift", "KgI0tqW", "barra", "avancado", "hinge", "composto"],
  ["gluteos", "swing-kettlebell", "Swing com Kettlebell", "kettlebell swing", "UHJlbu3", "kettlebell", "intermediario", "hinge", "composto"],

  ["adutores", "cadeira-adutora", "Cadeira Adutora", "lever seated hip adduction", "oHsrypV", "maquina", "iniciante", "side"],
  ["adutores", "aducao-quadril-polia", "Adução de Quadril na Polia", "cable hip adduction", "hBGWILP", "polia", "iniciante", "side"],
  ["adutores", "aducao-quadril-deitado", "Adução de Quadril Deitado", "side lying hip adduction (male)", "c8f5cSY", "peso-corporal", "iniciante", "side"],
  ["adutores", "prancha-lateral-aducao", "Prancha Lateral com Adução", "side plank hip adduction", "VO2qeJg", "peso-corporal", "avancado", "hold"],

  ["abdutores", "abducao-gluteo-maquina", "Cadeira Abdutora", "lever seated hip abduction", "CHpahtl", "maquina", "iniciante", "side"],
  ["abdutores", "abducao-elastico-sentado", "Abdução Sentado com Elástico", "resistance band seated hip abduction", "0xDpB4L", "elastico", "iniciante", "side"],
  ["abdutores", "abducao-lateral-quadril", "Abdução Lateral de Quadril", "side hip abduction", "7WaDzyL", "peso-corporal", "iniciante", "side"],
  ["abdutores", "prancha-lateral-abducao", "Prancha Lateral com Abdução", "side bridge hip abduction", "WL4EmxJ", "peso-corporal", "avancado", "hold"],

  ["abdomen", "abdominal-supra", "Abdominal Supra", "crunch floor", "TFqbd8t", "peso-corporal", "iniciante", "crunch"],
  ["abdomen", "abdominal-polia-ajoelhado", "Abdominal na Polia Ajoelhado", "cable kneeling crunch", "WW95auq", "polia", "iniciante", "crunch"],
  ["abdomen", "elevacao-pernas-suspenso", "Elevação de Pernas Suspenso", "hanging leg raise", "I3tsCnC", "peso-corporal", "intermediario", "raise"],
  ["abdomen", "abdominal-bicicleta", "Abdominal Bicicleta", "air bike", "1ZFqTDN", "peso-corporal", "iniciante", "twist"],
  ["abdomen", "prancha-frontal-carga", "Prancha Frontal com Carga", "weighted front plank", "VBAWRPG", "peso-corporal", "intermediario", "hold"],
  ["abdomen", "abdominal-infra-polia", "Abdominal Infra na Polia", "cable reverse crunch", "RqOtqD7", "polia", "intermediario", "raise"],
  ["abdomen", "abdominal-declinado", "Abdominal Declinado", "decline crunch", "9Ap7miY", "peso-corporal", "intermediario", "crunch"],
  ["abdomen", "elevacao-pernas-paralela", "Elevação de Pernas na Paralela", "captains chair straight leg raise", "weoDEpH", "peso-corporal", "intermediario", "raise"],
  ["abdomen", "inseto-morto", "Dead Bug", "dead bug", "iny3m5y", "peso-corporal", "iniciante", "hold"],
  ["abdomen", "rolamento-abdominal-barra", "Rolamento Abdominal com Barra", "barbell rollerout", "7M66AVi", "barra", "avancado", "hold"],

  ["obliquos", "giro-russo", "Giro Russo", "russian twist", "XVDdcoj", "peso-corporal", "iniciante", "twist"],
  ["obliquos", "rotacao-tronco-polia", "Rotação de Tronco na Polia", "cable twist", "aVs3BR3", "polia", "iniciante", "twist"],
  ["obliquos", "inclinacao-lateral-halter", "Inclinação Lateral com Halter", "dumbbell side bend", "IpONWYv", "halteres", "iniciante", "twist"],
  ["obliquos", "toque-calcanhar", "Toque Alternado no Calcanhar", "alternate heel touchers", "qaZVsGk", "peso-corporal", "iniciante", "crunch"],
  ["obliquos", "abdominal-cruzado", "Abdominal Cruzado", "cross body crunch", "rbu5UUb", "peso-corporal", "iniciante", "crunch"],
  ["obliquos", "elevacao-joelhos-obliquo", "Elevação de Joelhos Oblíqua", "hanging oblique knee raise", "BaE7O6U", "peso-corporal", "avancado", "raise"],
  ["obliquos", "prancha-rotacao", "Prancha com Rotação", "front plank with twist", "CosupLu", "peso-corporal", "intermediario", "hold"],

  ["antebracos", "rosca-punho-barra", "Rosca de Punho com Barra", "barbell wrist curl", "82LxxkW", "barra", "iniciante", "wrist"],
  ["antebracos", "rosca-punho-inversa-barra", "Rosca de Punho Inversa com Barra", "barbell reverse wrist curl", "LsZkfU6", "barra", "iniciante", "wrist"],
  ["antebracos", "rosca-punho-halteres", "Rosca de Punho com Halteres", "dumbbell seated palms up wrist curl", "2dImyQ8", "halteres", "iniciante", "wrist"],
  ["antebracos", "rosca-punho-inversa-halteres", "Rosca de Punho Inversa com Halteres", "dumbbell reverse wrist curl", "BLCvwr2", "halteres", "iniciante", "wrist"],
  ["antebracos", "rosca-punho-polia", "Rosca de Punho na Polia", "cable wrist curl", "LrV4s90", "polia", "iniciante", "wrist"],
  ["antebracos", "rosca-punho-smith", "Rosca de Punho no Smith", "smith seated wrist curl", "B6dAO1t", "smith", "iniciante", "wrist"]
];

export const coreLegCatalog = ROWS.map(([category, id, displayName, sourceName, sourceId, equipmentId, level, move, exerciseType]) => {
  const order = ROWS.filter((row) => row[0] === category).map((row) => row[1]);
  const guide = MOVES[move];
  return buildRow(order, {
    category,
    id,
    displayName,
    sourceName,
    sourceId,
    equipmentId,
    equipment: EQUIPMENT[equipmentId],
    level,
    exerciseType: exerciseType || "isolamento",
    instructions: guide.steps.map((text, i) => ({ step: i + 1, text })),
    importantTips: guide.tips,
    commonErrors: guide.errors
  });
});
