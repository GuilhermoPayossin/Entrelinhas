import { names as english, roster, type Hero, type Lang } from "./catalog";
import titles from "./localNames.json";

export const heroNames = { ...titles, en: english };
export const languageTags = { pt: "pt-BR", en: "en", es: "es-419" };
const simplify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const aliases = Object.fromEntries(
  roster.map((id) => [
    id,
    [
      english[id],
      titles.pt[id],
      titles.es[id],
      ...(id === "doorman" ? ["O Porteiro"] : []),
    ].map(simplify),
  ]),
) as Record<Hero, string[]>;
export const matchesHero = (id: Hero, query: string) =>
  aliases[id].some((name) => name.includes(simplify(query)));

const words = {
  title: [
    "Entrelinhas • Conversas de Deadlock",
    "Between the Lines • Deadlock Conversations",
    "Entre líneas • Conversaciones de Deadlock",
  ],
  brand: ["Entrelinhas", "Between the Lines", "Entre líneas"],
  missing: [
    "Essa dupla ainda não tem uma conversa disponível.",
    "There are no conversations for this pair yet.",
    "Esta pareja aún no tiene conversaciones.",
  ],
  invalid: [
    "Dupla indisponível. Escolha outros heróis.",
    "Pair unavailable. Choose two other heroes.",
    "Pareja no disponible. Elige a otros héroes.",
  ],
  noWith: [
    "Sem conversa com ",
    "No conversations with ",
    "Sin conversaciones con ",
  ],
  noStart: [
    "Sem falas de início de partida.",
    "No match start lines.",
    "Sin diálogos de inicio de partida.",
  ],
  same: [
    "Este herói já está na dupla.",
    "That hero is already in the pair.",
    "Ese héroe ya forma parte de la pareja.",
  ],
  select: ["Escolha a dupla", "Choose a pair", "Elige una pareja"],
  first: ["Troque o primeiro", "Replace first hero", "Cambia al primero"],
  second: ["Troque o segundo", "Replace second hero", "Cambia al segundo"],
  selection: ["Voltar à seleção", "Back to selection", "Volver a la selección"],
  info: [
    "Sobre o Entrelinhas",
    "About Between the Lines",
    "Acerca de Entre líneas",
  ],
  language: ["Idioma", "Language", "Idioma"],
  volume: ["Volume", "Volume", "Volumen"],
  start: ["Início de partida", "Match start", "Inicio de partida"],
  conversation: ["Conversa", "Conversation", "Conversación"],
  conversations: ["Conversas", "Conversations", "Conversaciones"],
  emptyPair: ["Sem conversa", "No conversations", "Sin conversaciones"],
  loading: ["Carregando…", "Loading…", "Cargando…"],
  search: ["Buscar herói", "Find a hero", "Buscar héroe"],
  of: ["de", "of", "de"],
  partners: ["parceiros", "partners", "compañeros"],
  heroes: ["Heróis", "Heroes", "Héroes"],
  prevPage: ["Heróis anteriores", "Previous heroes", "Héroes anteriores"],
  nextPage: ["Próximos heróis", "Next heroes", "Siguientes héroes"],
  emptySearch: [
    "Nenhum herói com esse nome.",
    "No matching heroes.",
    "No hay héroes con ese nombre.",
  ],
  stays: ["continua na dupla", "stays in the pair", "sigue en la pareja"],
  chooseOther: ["Escolha outro herói", "Pick another hero", "Elige otro héroe"],
  hint: [
    "Selecione dois heróis para ouvir as conversas",
    "Pick two heroes to hear their conversations",
    "Elige dos héroes para escuchar sus conversaciones",
  ],
  random: ["Sortear dupla", "Random pair", "Pareja al azar"],
  show: ["Ver conversas", "View conversations", "Ver conversaciones"],
  undo: ["Desfazer", "Undo", "Deshacer"],
  cancel: ["Cancelar", "Cancel", "Cancelar"],
  about: ["Sobre o arquivo", "About the archive", "Acerca del archivo"],
  favorites: ["Favoritos", "Favorites", "Favoritos"],
  settings: ["Configurações", "Settings", "Configuración"],
  sound: ["Áudio", "Audio", "Audio"],
  animation: ["Animação", "Motion", "Animación"],
  motion: [
    "Movimento de quem fala",
    "Speaker movement",
    "Movimiento de quien habla",
  ],
  elements: ["Na conversa", "Conversation display", "En la conversación"],
  names: ["Nomes da dupla", "Hero names", "Nombres de la pareja"],
  navigation: [
    "Seletor de conversas",
    "Conversation selector",
    "Selector de conversaciones",
  ],
  controls: [
    "Controles de reprodução",
    "Playback controls",
    "Controles de reproducción",
  ],
  progress: ["Barra de progresso", "Progress bar", "Barra de progreso"],
  actions: ["Favorito e link", "Favorite and share", "Favorito y enlace"],
  subtitles: ["Caixa de fala", "Dialogue box", "Cuadro de diálogo"],
  record: ["Gravação", "Recording", "Grabación"],
  playPause: ["Reproduzir ou pausar", "Play or pause", "Reproducir o pausar"],
  general: ["Geral", "General", "General"],
  shortcuts: ["Atalhos", "Shortcuts", "Atajos"],
  spaceKey: ["Espaço", "Space", "Espacio"],
  shortcutHint: [
    "Selecione uma ação e pressione uma letra, número, seta ou espaço. Você pode combinar com Shift. Se a tecla já estiver em uso, as ações trocam de atalho.",
    "Select an action, then press a letter, number, arrow or space. You can combine it with Shift. Keys already in use swap actions.",
    "Elige una acción y pulsa una letra, número, flecha o espacio. Puedes combinarla con Shift. Si la tecla ya está en uso, se intercambiarán los atajos.",
  ],
  notAllowed: [
    "Use letras, números, setas ou espaço, com ou sem Shift.",
    "Use letters, numbers, arrows or space, with or without Shift.",
    "Usa letras, números, flechas o espacio, con o sin Shift.",
  ],
  pressKey: [
    "Pressione uma tecla ou Esc para cancelar.",
    "Press a key or Esc to cancel.",
    "Pulsa una tecla o Esc para cancelar.",
  ],
  escapeNote: [
    "Esc fecha menus ou volta à seleção. Os atalhos valem durante a conversa.",
    "Esc closes menus or returns to selection. Shortcuts apply during conversations.",
    "Esc cierra los menús o vuelve a la selección. Los atajos se usan en la conversación.",
  ],
  swapped: [
    "Atalhos trocados.",
    "Shortcuts swapped.",
    "Atajos intercambiados.",
  ],
  keysReset: [
    "Atalhos restaurados.",
    "Shortcuts restored.",
    "Atajos restablecidos.",
  ],
  resetKeys: [
    "Restaurar atalhos padrão",
    "Reset shortcuts",
    "Restablecer atajos",
  ],
  advanceTitle: ["Avanço automático", "Auto-advance", "Avance automático"],
  delayLabel: ["Intervalo", "Delay", "Intervalo"],
  autoScenes: [
    "Entre conversas",
    "Between conversations",
    "Entre conversaciones",
  ],
  countdownScene: [
    "Próxima conversa em {s} s",
    "Next conversation in {s}s",
    "Siguiente conversación en {s} s",
  ],
  keepHero: [
    "Manter apenas {name}",
    "Keep only {name}",
    "Conservar solo a {name}",
  ],
  recordHint: [
    "Deixe só os heróis e a legenda, se estiver ativa. Toque na cena ou pressione {hide} para voltar. {play} pausa e retoma o áudio.",
    "Show just the heroes and captions, if enabled. Tap the scene or press {hide} to return. {play} pauses or resumes playback.",
    "Muestra solo los héroes y los subtítulos, si están activos. Toca la escena o pulsa {hide} para volver. {play} pausa o reanuda el audio.",
  ],
  clean: ["Ocultar interface", "Hide interface", "Ocultar interfaz"],
  recordStart: [
    "Reproduzir do início sem interface",
    "Play from the start with UI hidden",
    "Reproducir desde el inicio sin interfaz",
  ],
  restoreUI: ["Mostrar interface", "Show interface", "Mostrar interfaz"],
  retryCatalog: [
    "Não foi possível carregar as conversas. Tentar de novo",
    "Couldn’t load conversations. Try again",
    "No se pudieron cargar las conversaciones. Reintentar",
  ],
  resetOptions: [
    "Restaurar aparência padrão",
    "Reset display settings",
    "Restablecer vista",
  ],
  prevScene: [
    "Conversa anterior",
    "Previous conversation",
    "Conversación anterior",
  ],
  opening: [
    "Abrindo o arquivo…",
    "Opening the archive…",
    "Abriendo el archivo…",
  ],
  audioNote: [
    "O áudio é em inglês. O espanhol combina legendas do jogo e traduções complementares feitas com auxílio de tradução automática. EN indica uma fala sem tradução.",
    "Voices are in English. Spanish combines in-game subtitles with additional machine-assisted translations. EN marks an untranslated line.",
    "El audio está en inglés. Los subtítulos en español combinan textos del juego y traducciones adicionales con apoyo de traducción automática. EN indica una frase sin traducir.",
  ],
  mute: ["Silenciar", "Mute", "Silenciar"],
  unmute: ["Ativar som", "Unmute", "Activar sonido"],
  emptySaved: [
    "Marque o coração durante uma conversa para encontrá-la aqui.",
    "Tap the heart during a conversation to save it here.",
    "Toca el corazón durante una conversación para guardarla aquí.",
  ],
  intro: [
    "O que os heróis de Deadlock dizem uns aos outros antes de a partida começar?",
    "What do Deadlock heroes say to each other before a match?",
    "¿Qué se dicen los héroes de Deadlock antes de que empiece la partida?",
  ],
  aboutRoster: [
    "Este arquivo de fãs reúne {n} heróis de Deadlock.",
    "This fan archive features {n} Deadlock heroes.",
    "Este archivo de fans reúne a {n} héroes de Deadlock.",
  ],
  aboutCount: [
    "São {n} conversas entre {p} duplas.",
    "Explore {n} conversations between {p} pairs.",
    "Hay {n} conversaciones entre {p} parejas.",
  ],
  offline: [
    "Sem o jogo conectado, as conversas do trio original abrem na fonte.",
    "Without the game installed, the original trio’s conversations open at the source.",
    "Sin el juego instalado, las conversaciones del trío original se abren en la fuente.",
  ],
  keys: [
    "Na seleção, use as setas para navegar, Enter para escolher e Esc para voltar. Veja os atalhos de reprodução em Configurações.",
    "Use the arrows to browse, Enter to choose and Esc to go back. Find playback shortcuts in Settings.",
    "Usa las flechas para navegar, Enter para elegir y Esc para volver. Consulta los atajos de reproducción en Configuración.",
  ],
  rights: [
    "Projeto independente de Guilhermo Payossin, sem afiliação oficial. Deadlock, personagens, falas e traduções pertencem à Valve.",
    "An independent fan project by Guilhermo Payossin. Deadlock, its characters, dialogue and translations belong to Valve. No official affiliation.",
    "Proyecto independiente de Guilhermo Payossin, sin afiliación oficial. Deadlock, sus personajes, diálogos y traducciones pertenecen a Valve.",
  ],
  credits: [
    "Créditos e licenças",
    "Credits and licenses",
    "Créditos y licencias",
  ],
  sources: [
    "Os nomes localizados vêm da instalação do jogo. Artes de seleção e cards da ",
    "Localized names come from the game files. Selection art and cards from the ",
    "Los nombres traducidos provienen del juego. Ilustraciones y retratos de ",
  ],
  close: ["Fechar", "Close", "Cerrar"],
  missingLine: [
    "Fala indisponível. Abrimos a última encontrada.",
    "Line unavailable. Showing the last available line.",
    "Frase no disponible. Abrimos la última que encontramos.",
  ],
  removed: [
    "Removida dos favoritos",
    "Removed from favorites",
    "Eliminada de favoritos",
  ],
  saved: ["Conversa favorita", "Saved to favorites", "Guardada en favoritos"],
  copied: [
    "Link da fala copiado",
    "Line link copied",
    "Enlace de la frase copiado",
  ],
  copyPrompt: [
    "Copie o link da fala",
    "Copy the link to this line",
    "Copia el enlace de la frase",
  ],
  switchFirst: [
    "Trocar primeiro herói",
    "Change first hero",
    "Cambiar al primer héroe",
  ],
  switchSecond: [
    "Trocar segundo herói",
    "Change second hero",
    "Cambiar al segundo héroe",
  ],
  viewer: [
    "Esta conversa está disponível no Voice Line Viewer.",
    "This conversation is available in Voice Line Viewer.",
    "Esta conversación está disponible en Voice Line Viewer.",
  ],
  nextScene: [
    "Próxima conversa",
    "Next conversation",
    "Siguiente conversación",
  ],
  line: ["Fala", "Line", "Frase"],
  lines: ["falas", "lines", "frases"],
  restart: [
    "Reiniciar conversa",
    "Restart conversation",
    "Reiniciar conversación",
  ],
  prev: ["Fala anterior", "Previous line", "Frase anterior"],
  pause: ["Pausar", "Pause", "Pausar"],
  replay: ["Repetir conversa", "Replay conversation", "Repetir conversación"],
  play: ["Reproduzir", "Play", "Reproducir"],
  next: ["Próxima fala", "Next line", "Siguiente frase"],
  read: ["Ler conversa", "Read conversation", "Leer conversación"],
  favorite: [
    "Favoritar conversa",
    "Favorite conversation",
    "Agregar a favoritos",
  ],
  share: ["Copiar link", "Copy link", "Copiar enlace"],
  error: [
    "Falha no áudio · Tentar de novo",
    "Audio error · Try again",
    "Error de audio · Reintentar",
  ],
  source: ["Abrir na fonte", "Open source page", "Abrir en la fuente"],
  again: ["Ouvir de novo", "Listen again", "Volver a escuchar"],
  back: ["Voltar", "Back", "Volver"],
  swap: ["Trocar", "Replace", "Cambiar"],
  add: ["Incluir", "Add", "Incluir"],
  remove: [
    "Quem sai da dupla?",
    "Who should leave the pair?",
    "¿A quién quieres cambiar?",
  ],
  origin: ["Fonte", "Source", "Fuente"],
  fullSource: [
    "Abrir conversa atual na fonte",
    "Open this conversation at the source",
    "Abrir esta conversación en la fuente",
  ],
} as const;
export function translate(lang: Lang) {
  const i = { pt: 0, en: 1, es: 2 }[lang];
  return (key: keyof typeof words) => words[key][i];
}
