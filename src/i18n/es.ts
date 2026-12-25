/**
 * Textos de la interfaz en español (RNF-05). Todo texto visible sale de aquí.
 * Las plantillas del registro de combate (`log`) las usa `src/battle/translate.ts`; el resto de secciones las añade cada pantalla.
 */

const STAT_LABELS = {
  atk: 'El Ataque',
  def: 'La Defensa',
  spa: 'El Ataque Especial',
  spd: 'La Defensa Especial',
  spe: 'La Velocidad',
  accuracy: 'La precisión',
  evasion: 'La evasión',
} as const

const STATUS_INFLICTED = {
  brn: (mon: string) => `¡${mon} se ha quemado!`,
  par: (mon: string) => `¡${mon} se ha paralizado! Quizá no pueda moverse.`,
  slp: (mon: string) => `¡${mon} se ha dormido!`,
  psn: (mon: string) => `¡${mon} se ha envenenado!`,
  tox: (mon: string) => `¡${mon} se ha envenenado gravemente!`,
  frz: (mon: string) => `¡${mon} se ha congelado!`,
} as const

const STATUS_CURED = {
  brn: (mon: string) => `¡${mon} se ha curado de la quemadura!`,
  par: (mon: string) => `¡${mon} se ha curado de la parálisis!`,
  slp: (mon: string) => `¡${mon} se ha despertado!`,
  psn: (mon: string) => `¡${mon} se ha curado del envenenamiento!`,
  tox: (mon: string) => `¡${mon} se ha curado del envenenamiento!`,
  frz: (mon: string) => `¡${mon} se ha descongelado!`,
} as const

const WEATHER_STARTED = {
  raindance: 'Ha comenzado a caer una lluvia.',
  sunnyday: 'El sol brilla con fuerza.',
  sandstorm: 'Se ha desatado una tormenta de arena.',
  hail: 'Está cayendo granizo.',
} as const

const WEATHER_CONTINUES = {
  raindance: 'La lluvia sigue cayendo.',
  sunnyday: 'El sol sigue brillando con fuerza.',
  sandstorm: 'La tormenta de arena arrecia.',
  hail: 'El granizo sigue cayendo.',
} as const

const WEATHER_ENDED = {
  raindance: 'La lluvia ha cesado.',
  sunnyday: 'El sol ha dejado de brillar con fuerza.',
  sandstorm: 'La tormenta de arena ha amainado.',
  hail: 'Ha dejado de caer granizo.',
} as const

const CANT_MOVE_REASONS = {
  par: (mon: string) => `¡${mon} está totalmente paralizado y no puede moverse!`,
  slp: (mon: string) => `¡${mon} sigue durmiendo!`,
  frz: (mon: string) => `¡${mon} está congelado y no puede moverse!`,
  flinch: (mon: string) => `¡${mon} se ha acobardado y no puede atacar!`,
  recharge: (mon: string) => `¡${mon} necesita recargarse y no puede moverse!`,
  attract: (mon: string) => `¡El enamoramiento impide atacar a ${mon}!`,
  nopp: (mon: string) => `¡${mon} no tiene PP para usar ese movimiento!`,
} as const

const DAMAGE_SOURCES = {
  brn: (mon: string) => `¡${mon} sufre quemaduras!`,
  psn: (mon: string) => `¡${mon} sufre los efectos del veneno!`,
  tox: (mon: string) => `¡${mon} sufre los efectos del veneno!`,
  confusion: (mon: string) => `¡${mon} se ha hecho daño por la confusión!`,
  sandstorm: (mon: string) => `¡La tormenta de arena zarandea a ${mon}!`,
  hail: (mon: string) => `¡El granizo golpea a ${mon}!`,
  leechseed: (mon: string) => `¡Las Drenadoras restan PS a ${mon}!`,
  stealthrock: (mon: string) => `¡Unas piedras puntiagudas se clavan en ${mon}!`,
  spikes: (mon: string) => `¡${mon} ha sido herido por las púas!`,
  recoil: (mon: string) => `¡${mon} se ha herido por el retroceso!`,
  curse: (mon: string) => `¡${mon} sufre los efectos de la maldición!`,
  nightmare: (mon: string) => `¡${mon} sufre una pesadilla!`,
} as const


const STAT_NAMES = {
  hp: 'PS',
  atk: 'Ataque',
  def: 'Defensa',
  spa: 'At. Esp.',
  spd: 'Def. Esp.',
  spe: 'Velocidad',
} as const

const NATURES = {
  Hardy: 'Fuerte', Lonely: 'Huraña', Brave: 'Audaz', Adamant: 'Firme', Naughty: 'Pícara',
  Bold: 'Osada', Docile: 'Dócil', Relaxed: 'Plácida', Impish: 'Agitada', Lax: 'Floja',
  Timid: 'Miedosa', Hasty: 'Activa', Serious: 'Seria', Jolly: 'Alegre', Naive: 'Ingenua',
  Modest: 'Modesta', Mild: 'Afable', Quiet: 'Mansa', Bashful: 'Tímida', Rash: 'Alocada',
  Calm: 'Serena', Gentle: 'Amable', Sassy: 'Grosera', Careful: 'Cauta', Quirky: 'Rara',
} as const

const BATTLE_STATUS = {
  brn: 'Quemado',
  par: 'Paralizado',
  slp: 'Dormido',
  psn: 'Envenenado',
  tox: 'Gravemente envenenado',
  frz: 'Congelado',
} as const

/** Aviso de proyecto fan: pie de Hoy y Ayuda. */
export const FAN_NOTICE =
  'Daily PWT es un proyecto de fans, no oficial y sin ánimo de lucro. Pokémon y sus nombres son marcas de Nintendo, Creatures Inc., GAME FREAK inc. y The Pokémon Company. Este sitio no está afiliado a ninguna de ellas.'

const BATTLE_WEATHER = {
  raindance: 'Lluvia',
  sunnyday: 'Sol',
  sandstorm: 'Torm. arena',
  hail: 'Granizo',
} as const

const REGIONS = {
  kanto: 'Kanto',
  johto: 'Johto',
  hoenn: 'Hoenn',
  sinnoh: 'Sinnoh',
  unova: 'Teselia',
} as const

/** «1 solicitud de amistad pendiente», «2 solicitudes…» (botón Estadísticas y pestaña Amigos, RF-111). */
const pendingRequests = (count: number) => `${count} ${count === 1 ? 'solicitud de amistad pendiente' : 'solicitudes de amistad pendientes'}`

export const es = {
  app: {
    name: 'Daily PWT',
    skipToContent: 'Saltar al contenido',
    headerActions: 'Menú',
    loadingArbol: 'Cargando el Árbol de Combate…',
  },

  errors: {
    engine: 'El motor de combate ha fallado. Vuelve a Hoy e inténtalo de nuevo.',
    worker: 'No se ha podido iniciar el combate. Vuelve a Hoy e inténtalo de nuevo.',
  },


  /** Abreviaturas de los tipos para chips estrechos (como los iconos del juego, que también abrevian). */
  typeShort: {
    normal: 'NORMAL', fire: 'FUEGO', water: 'AGUA', electric: 'ELÉCTR', grass: 'PLANTA', ice: 'HIELO', fighting: 'LUCHA', poison: 'VENENO',
    ground: 'TIERRA', flying: 'VOLAD', psychic: 'PSÍQUI', bug: 'BICHO', rock: 'ROCA', ghost: 'FANTAS', dragon: 'DRAGÓN', dark: 'SINIES', steel: 'ACERO',
  },

  today: {
    challengeNumber: (number: number) => `#${number}`,
    nextChallengeIn: 'Próximo reto en',
    dataError: 'No se han podido preparar los datos del reto de hoy. Recarga la página o vuelve más tarde.',
    // DEC-129: al pulsar Empezar con una versión nueva de la web llegando; la página se recarga sola al terminar.
    updating: 'Hay una versión nueva de la web. Se está cargando y la página se recargará sola en un momento.',

    rivalSection: 'Tu rival de hoy',
    rivalTeam: 'Equipo rival',
    categories: { leader: 'Líder de gimnasio', champion: { M: 'Campeón', F: 'Campeona' } },
    regions: REGIONS,
    /** Va seguido de la placa del tipo, que ya lleva su nombre. */
    specialty: 'Especialidad:',
    // «de jugadores» (decisión de Jose, 29/10/2026): con solo «Victorias» parecían las del rival o las propias.
    dayWins: (wins: number, players: number) => `Victorias de jugadores: ${wins}/${players}`,
    dayWinsLoading: 'Victorias de jugadores: …',
    dayWinsHint: 'Jugadores que han ganado hoy a este rival / jugadores que han terminado su combate oficial de hoy',
    showRivalDetails: 'Ver movimientos y objetos del rival',
    hideRivalDetails: 'Ocultar movimientos y objetos del rival',
    itemLabel: 'Objeto:',
    abilityLabel: 'Habilidad:',
    moves: 'Movimientos',

    playerSection: 'Tu equipo',
    playerSectionHint: 'Elige con quién empiezas el combate.',
    types: 'Tipos',
    baseStatTotal: (total: number) => `Total de stats base: ${total}`,
    statsTitle: 'Stats a Nv. 50',
    statNames: STAT_NAMES,
    categoryNames: { Physical: 'Físico', Special: 'Especial', Status: 'Estado' },
    power: 'Pot.',
    accuracy: 'Prec.',
    notApplicable: '—',
    leadButton: 'Sacar primero',
    leadSelected: 'Sale primero',

    fight: 'Combatir',
    fightHint: 'Elige tu Pokémon inicial para poder combatir.',
    officialFight: 'Combate oficial',
    practiceFight: 'Práctica',
    practiceAfterOfficial: 'La práctica se abre al terminar el combate oficial de hoy.',
    practiceHint: 'La práctica es ilimitada, no cuenta para nada y no se guarda.',
    official: {
      play: 'Jugar',
      resume: 'Reanudar',
      won: (turns: number, alive: number) => `Victoria · ${turns} ${turns === 1 ? 'turno' : 'turnos'} · ${alive}/6 en pie`,
      lost: (turns: number, alive: number) => `Derrota · ${turns} ${turns === 1 ? 'turno' : 'turnos'} · ${alive}/6 en pie`,
      void: 'Anulado: no se pudo reanudar',
      doneHint: 'Ya has jugado el combate oficial de hoy. Mañana, uno nuevo; mientras, puedes practicar.',
      resumeHint: 'Tu combate oficial de hoy sigue en curso: retómalo donde lo dejaste.',
      expired: (number: number) => `Tu combate oficial del reto #${number} se quedó sin terminar a medianoche: cuenta como derrota. Ya tienes el reto nuevo.`,
      notSaved: 'Este navegador no deja guardar datos: el combate oficial no se podrá reanudar si recargas ni se recordará mañana.',
      otherDevice: 'Ya habías empezado el combate oficial de hoy en otro dispositivo: este no cuenta. Puedes reanudar aquel desde aquí.',
      teamChanged: 'Con la versión nueva de la web tu equipo de hoy es otro. Tu combate oficial vuelve a empezar: elige de nuevo tu primer Pokémon.',
      resumeFailed: 'No se ha podido reanudar tu combate oficial (los datos del reto o el guardado no coinciden). Cuenta como jugado, sin victoria ni derrota, y no se puede repetir hoy. Puedes practicar.',
    },

    fanNotice: FAN_NOTICE,
  },

  battle: {
    heading: 'Combate',
    exit: 'Salir',
    forfeit: 'Rendirse',
    switchMon: 'Cambiar',
    pokemonLabel: 'Pokémon',
    speed: (multiplier: number) => `Velocidad: x${multiplier}`,
    you: 'Tú',
    remaining: (alive: number, total: number) => `${alive}/${total}`,
    remainingLabel: (side: string) => `Pokémon en pie: ${side}`,
    level: 'Nv. 50',
    hpLabel: 'PS',
    percent: (value: number) => `${value} %`,
    hpValues: (current: number, max: number) => `${current}/${max}`,
    fieldLabel: 'Campo de combate',
    /** Pancarta VS del PWT (RF-137): logo y nombre accesible. */
    vsScreen: 'VS',
    vsLabel: (player: string, rival: string) => `${player} contra ${rival}`,
    controlsLabel: 'Pantalla táctil',
    logLabel: 'Registro del combate',
    status: BATTLE_STATUS,
    weather: BATTLE_WEATHER,
    weatherUnknown: 'Clima',
    weatherTurnsLeft: (turns: number) => (turns === 1 ? ', queda 1 turno' : `, quedan ${turns} turnos`),
    // Pastilla y pantalla «Estado» (RF-44b): efectos del campo, de cada lado y de los dos Pokémon en combate.
    fieldStatus: {
      pill: 'Estado',
      open: 'Ver el estado del combate',
      title: 'Estado del combate',
      rowTags: { field: 'CAMPO', player: 'TÚ', rival: 'RIVAL' },
      rowNames: { field: 'Campo', player: 'Tu lado', rival: 'Lado rival' },
      cardAria: (name: string, side: 'player' | 'rival') => `${name} (${side === 'player' ? 'tu Pokémon' : 'rival'}): ver detalle en el mensaje`,
      rowAria: (name: string) => `${name}: ver detalle en el mensaje`,
      nothing: 'Nada',
      noChanges: 'Sin cambios',
      more: (count: number) => `y ${count} más`,
      layers: (label: string, layers: number) => `${label} ×${layers}`,
      turnsLong: (turns: number) => (turns === 1 ? '1 turno' : `${turns} turnos`),
      statsLong: { atk: 'Ataque', def: 'Defensa', spa: 'At. Esp.', spd: 'Def. Esp.', spe: 'Velocidad', accuracy: 'Precisión', evasion: 'Evasión' },
      statsShort: { atk: 'Ata', def: 'Def', spa: 'AtE', spd: 'DfE', spe: 'Vel', accuracy: 'Pre', evasion: 'Eva' },
      boost: (stat: string, amount: number) => `${stat} ${amount > 0 ? '+' : '−'}${Math.abs(amount)}`,
      // Los que no son un movimiento (los demás, con su nombre de movimiento o habilidad).
      effects: { confusion: 'Confusión', attract: 'Enamorado', partiallytrapped: 'Atrapado', trapped: 'Sin escapatoria', futuremove: 'Ataque futuro' } as Record<string, string>,
      noActive: '—',
    },

    movesLabel: 'Movimientos',
    ppLabel: 'PP',
    moveAria: (name: string, typeLabel: string | null, pp: { current: number; max: number } | null) =>
      `${name}${typeLabel ? `, tipo ${typeLabel}` : ''}${pp ? `, PP ${pp.current} de ${pp.max}` : ''}`,
    struggle: 'Forcejeo',
    unknownMove: 'Movimiento',
    moveReasons: {
      noPp: 'Sin PP: agotado.',
      blocked: 'No se puede usar ahora.',
    },
    waitingTurn: 'Esperando…',
    whatWillDo: (mon: string) => `¿Qué hará ${mon}?`,
    fight: 'Luchar',
    rivalTeam: 'Rival',
    rivalTeamAria: 'Ver el equipo rival',
    history: 'Registro',
    sound: 'Sonido',
    substitute: (mon: string) => `Sustituto de ${mon}`,
    historyClose: 'Cerrar',
    historyTitle: 'Registro del combate',
    historyEmpty: 'Todavía no ha pasado nada.',
    introAria: 'Introducción del combate',
    advanceHint: 'Toca o pulsa una tecla para avanzar',

    party: {
      label: 'Equipo',
      choosePrompt: 'Elige un Pokémon.',
      forcedPrompt: 'Elige el siguiente Pokémon.',
      playerPrompt: 'Equipo del jugador.',
      rivalLabel: 'Equipo rival',
      rivalPrompt: (trainer: string) => `Equipo de ${trainer}.`,
      memberAria: (name: string, level: string, hp: string, state: string) => `${name} ${level} ${hp} PS${state ? `, ${state}` : ''}`,
      options: { switch: 'Cambiar', summary: 'Datos', cancel: 'Cancelar' },
      optionsLabel: (name: string) => `¿Qué hacer con ${name}?`,
      fainted: 'Debilitado',
      inBattle: 'En combate',
      reasonFainted: 'Está debilitado y no puede combatir.',
      reasonActive: 'Ya está en combate.',
      levelShort: (level: number) => `Nv.${level}`,
      levelLong: (level: number) => `Nv. ${level}`,
    },
    summary: {
      label: (name: string) => `Datos de ${name}`,
      heading: 'DATOS DEL POKÉMON',
      pageTitles: { info: 'Información', skills: 'Habilidades y estadísticas', moves: 'Movimientos' },
      pageNames: ['Información', 'Habilidades', 'Movimientos'],
      previousPage: 'Página anterior',
      nextPage: 'Página siguiente',
      previousMon: 'Pokémon anterior',
      nextMon: 'Pokémon siguiente',
      back: 'Volver',
      close: 'Cerrar datos',
      pageCounter: (page: number, total: number) => `Página ${page} de ${total}`,
      natureLead: 'Naturaleza',
      natureNeutral: 'No cambia ninguna estadística.',
      natureEffect: (up: string, down: string) => `Sube ${up} y baja ${down}.`,
      dexNumber: 'N.º Dex',
      name: 'Nombre',
      types: 'Tipo',
      level: 'Nivel',
      nature: 'Naturaleza',
      gender: { M: 'Macho', F: 'Hembra' },
      genderless: 'Sin género',
      ability: 'Habilidad',
      item: 'Objeto',
      noItem: 'Ninguno',
      hp: 'PS',
      pp: 'PP',
      category: 'Categoría',
      power: 'Potencia',
      accuracy: 'Precisión',
      statUp: ' (sube con la naturaleza)',
      statDown: ' (baja con la naturaleza)',
      selectMove: (name: string) => `Ver detalle de ${name}`,
      natures: NATURES,
    },
    // Paneles laterales (RF-44c): tu equipo a la izquierda, el del rival a la derecha, y la ficha de lo pulsado.
    side: {
      playerTitle: 'Tu equipo',
      panelLabel: (title: string) => `Datos: ${title}`,
      alive: (alive: number, total: number) => `${alive} de ${total} en pie`,
      showMon: (name: string) => `Ver los datos de ${name}`,
      showMove: (name: string) => `Ficha del movimiento ${name}`,
      showItem: (name: string) => `Ficha del objeto ${name}`,
      showAbility: (name: string) => `Ficha de la habilidad ${name}`,
      statsLabel: 'Estadísticas',
      boostsLabel: 'Subidas y bajadas',
      hint: 'Pulsa un movimiento, el objeto, la habilidad o un Pokémon de abajo para ver sus datos aquí.',
      kinds: { item: 'Objeto', ability: 'Habilidad' },
      noDescription: 'Sin descripción.',
      effectiveness: { x4: 'Súper eficaz', x2: 'Súper eficaz', x1: 'Eficaz', xh: 'Poco eficaz', xq: 'Poco eficaz', x0: 'No le afecta' },
      multipliers: { x4: '×4', x2: '×2', x1: '×1', xh: '×½', xq: '×¼', x0: '×0' },
      against: (label: string, name: string, immune: boolean) => (immune ? `No afecta a ${name}` : `${label} contra ${name}`),
    },
    switchTitle: 'Elige un Pokémon',
    forcedSwitchTitle: 'Tu Pokémon se ha debilitado. Elige el siguiente.',
    back: 'Volver',
    switchStates: { fainted: 'Debilitado', active: 'En combate' },
    switchReasons: {
      trapped: 'Atrapado: no puedes cambiar de Pokémon.',
      nobody: 'No hay ningún Pokémon disponible para cambiar.',
    },

    forfeitTitle: '¿Quieres rendirte?',
    forfeitBody: 'Si te rindes, el combate cuenta como derrota.',
    forfeitConfirm: 'Sí, rendirme',
    exitTitle: '¿Salir del combate?',
    exitBody: 'Se descartará la partida y no podrás recuperarla.',
    exitBodyOfficial: 'El combate oficial queda guardado: podrás reanudarlo desde Hoy. No cuenta como otro intento.',
    forfeitBodyOfficial: 'Si te rindes, el combate oficial cuenta como derrota y hoy no podrás repetirlo.',
    modeOfficial: 'OFICIAL',
    modeReplay: 'REPETICIÓN',
    modeReplayLabel: 'Repetición del combate',
    modePractice: 'PRÁCTICA',
    modeLabel: (official: boolean) => (official ? 'Combate oficial' : 'Combate de práctica'),
    exitConfirm: 'Sí, salir',
    cancel: 'Cancelar',

    failure: 'Se ha producido un problema en el combate. Vuelve a Hoy e inténtalo de nuevo.',
    backToToday: 'Volver a Hoy',
  },

  result: {
    victory: 'Victoria',
    defeat: 'Derrota',
    victoryLead: '¡Has ganado el combate!',
    defeatReasons: {
      faint: 'Todos tus Pokémon se han debilitado.',
      forfeit: 'Te has rendido.',
      turnLimit: (turns: number) => `Se alcanzó el límite de ${turns} turnos: cuenta como derrota.`,
      tie: 'Ha habido un empate, que cuenta como derrota.',
    },
    turns: (turns: number) => `Turnos: ${turns}`,
    alive: (alive: number) => `Pokémon en pie: ${alive}`,
    rivalFainted: (fainted: number, total: number) => `Rivales debilitados: ${fainted}/${total}`,
    backToToday: 'Volver a Hoy',
    rematch: 'Otro combate',
    officialRecorded: 'Combate oficial registrado. «Otro combate» es una práctica: no cuenta para nada.',
    practiceNote: 'Práctica: no cuenta para nada.',
    watchReplay: 'Ver repetición',
    shareReplay: 'Compartir repetición',
    replaySharing: 'Creando el enlace…',
    replayCopied: 'Enlace de la repetición copiado.',
    replayCopyFailed: 'No se ha podido copiar; copia el enlace a mano:',
    replayShareFailed: 'No se ha podido compartir: hace falta conexión con el servidor. Puedes hacerlo luego desde el Historial.',
  },

  stats: {
    title: 'Estadísticas',
    open: 'Estadísticas',
    openPending: (count: number) => `Estadísticas (${pendingRequests(count)})`,
    close: 'Cerrar',
    played: 'Jugados',
    winPercent: '% victorias',
    winStreak: 'Racha de victorias',
    dayStreak: 'Racha de días',
    current: 'Actual',
    max: 'Máxima',
    empty: 'Aún no has terminado ningún combate oficial. Las prácticas no cuentan.',
    friendEmpty: 'Aún no tiene combates oficiales de días ya cerrados.',
    note: 'Solo cuentan los combates oficiales. Se guardan en este navegador.',
    noteAccount: 'Solo cuentan los combates oficiales. Se guardan en tu cuenta.',
  },

  // El contenido de Ayuda está en `esHelp.ts`, que se carga con su ventana (fuera de la ruta crítica, E2E-21).
  help: {
    open: 'Ayuda',
  },

  // Modos de juego (Jose, 11/11/2026): botón de la cabecera en el hueco de Ayuda, que pasa a Ajustes.
  modes: {
    open: 'Modos de juego',
    title: 'Modos de juego',
    daily: 'Reto diario',
    dailyHint: 'Un combate al día contra un entrenador del PWT.',
  },

  /** Jugar sin conexión (DEC-123; maqueta en docs/maquetas/sin-conexion/). */
  offline: {
    badge: 'Sin conexión',
    badgeHint: 'Sin conexión: sigues jugando con lo guardado en este dispositivo.',
    column: 'Sin conexión',
    ready: 'Listo sin conexión',
    readyToday: 'hoy',
    prepare: 'Preparar sin conexión',
    prepareLabel: (mode: string, size: string) => `Preparar ${mode} para jugar sin conexión (${size})`,
    downloading: 'Descargando',
    percent: (value: number) => `${value}\u00a0%`,
    cancel: 'Cancelar',
    cancelLabel: (mode: string) => `Cancelar la descarga de ${mode}`,
    readyLabel: (mode: string) => `${mode}: listo para jugar sin conexión`,
    /** Casilla lista de un modo con paquete: al pulsarla se ofrece borrar la descarga (maqueta `borrar-*.png`). */
    remove: 'Borrar',
    removeLabel: (mode: string) => `${mode}: listo para jugar sin conexión. Borrar la descarga`,
    removeTitle: 'Borrar la descarga',
    removeBody: (mode: string, size: string) => `Se borran de este dispositivo los sprites, la música y los gritos de ${mode} (${size}). Tus partidas no se tocan. Para jugarla sin conexión habrá que volver a prepararla.`,
    removeConfirm: 'Borrar',
    removeCancel: 'Cancelar',
    failed: 'Reintentar',
    failedLabel: (mode: string) => `La descarga de ${mode} no terminó. Reintentar`,
    size: (bytes: number) => (bytes >= 1024 ** 3
      ? `${new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(bytes / 1024 ** 3)}\u00a0GB`
      : bytes >= 1024 ** 2
        ? `${Math.round(bytes / 1024 ** 2)}\u00a0MB`
        // Una actualización de un modo preparado puede ser de pocos KB (solo los ficheros que cambiaron).
        : `${Math.max(1, Math.round(bytes / 1024))}\u00a0KB`),
  },

  settings: {
    title: 'Ajustes',
    open: 'Ajustes',
    help: 'Cómo se juega',
    speedTitle: 'Velocidad del combate',
    speedHint: 'También se cambia con el botón Velocidad durante el combate.',
    speedOption: (speed: number) => `x${speed}`,
    animationsTitle: 'Animaciones',
    animationModes: { always: 'Siempre', system: 'Según el sistema', never: 'Nunca' },
    animationsHint: 'Ataques, barras de vida, intro y cambios. «Según el sistema» las quita si tu dispositivo tiene «reducir movimiento» activado.',
    soundTitle: 'Sonido',
    soundOn: 'Activado',
    soundOff: 'Silenciado',
    volumeLabel: 'Volumen',
    volumeValue: (volume: number) => `${volume} %`,
    soundHint: 'Música y efectos del combate. No suena nada hasta que toques la página o pulses una tecla.',
    pinchMusicTitle: 'Música de vida baja',
    lastPokemonMusicTitle: 'Tema del último Pokémon',
    musicOn: 'Sí',
    musicOff: 'No',
    specialMusicHint: 'Desactivadas, sigue sonando el tema del rival.',
    dataTitle: 'Datos locales',
    dataHint: 'Tus estadísticas, rachas, el combate oficial de hoy y los ajustes se guardan en este navegador.',
    clear: 'Borrar datos locales',
    confirmTitle: '¿Borrar todos los datos?',
    confirmBody: 'Se borrarán tus estadísticas y rachas, el combate oficial de hoy (también si está a medias) y los ajustes. No se puede deshacer.',
    confirm: 'Sí, borrar',
    cancel: 'Cancelar',
    cleared: 'Datos borrados.',
  },

  // Cuenta, rankings y amigos (F4): aquí solo lo que se pinta al cargar; el resto, en `esCloud.ts`, fuera de la ruta crítica (E2E-21).
  account: {
    open: 'Cuenta',
    verified: 'Con cuenta',
    /** Nombre accesible del icono Cuenta con sesión de Google (RF-96b). */
    openSignedIn: (nickname: string) => `Cuenta: ${nickname} (con cuenta de Google)`,
    sessionLost: 'Se ha cerrado tu sesión de Google. Vuelve a iniciarla desde el icono Cuenta; mientras tanto, juegas sin cuenta.',
  },

  history: {
    open: 'Historial',
  },

  ranking: {
    tabMine: 'Yo',
    tabRankings: 'Rankings',
    tabFriends: 'Amigos',
    tabFriendsPending: (count: number) => `Amigos: ${pendingRequests(count)}`,
    loading: 'Cargando…',
    formatPoints: (points: number) => points.toLocaleString('es-ES', { maximumFractionDigits: 2 }),
    monthPoints: 'Puntos este mes',
    todaySurvivors: 'En pie hoy',
    survivors: (alive: number, total: number) => `${alive}/${total}`,
    todayPending: 'Los puntos de hoy se calculan a medianoche (hora de Madrid), con la media de todos los jugadores.',
    pointsHint: 'Puntos de un día: tus Pokémon en pie al ganar el oficial × el multiplicador del día, de ×1 a ×2 según lo difícil que fue para todos.',
  },

  friends: {
    signIn: 'Inicia sesión para añadir amigos.',
  },

  share: {
    button: 'Copiar',
    copied: 'Resultado copiado al portapapeles.',
    failed: 'No se ha podido copiar. Selecciona el texto y cópialo a mano.',
    title: (number: number) => `Daily PWT #${number}`,
    victory: (turns: number) => `✅ Victoria en ${turns} turnos`,
    defeat: (rivalFainted: number, total: number) => `❌ Derrota (${rivalFainted}/${total} rivales debilitados)`,
    streak: (streak: number) => `🔥 Racha: ${streak}`,
    alive: '🟩',
    fainted: '🟥',
  },

  log: {
    generic: 'Ha ocurrido algo en el combate.',
    unknownMove: 'un movimiento',
    unknownItem: 'un objeto',
    unknownAbility: 'una habilidad',
    unknownMon: 'el Pokémon',
    /** «el Garchomp de Cintia», como en N2/B2 (decisión de Jose); `translateLine` contrae «a el»/«de el» y pone la mayúscula. */
    rivalMon: (mon: string, trainer: string) => `el ${mon} de ${trainer}`,
    yourTeam: 'tu equipo',
    rivalTeam: 'el equipo rival',

    trainerTitle: {
      leader: { M: 'El Líder', F: 'La Líder' },
      champion: { M: 'El Campeón', F: 'La Campeona' },
    },
    challenge: (title: string, name: string) => `¡${title} ${name} te desafía!`,
    trainerSends: (trainer: string, mon: string) => `¡${trainer} saca a ${mon}!`,
    playerSends: (mon: string) => `¡Adelante, ${mon}!`,
    rivalSwitchIn: (trainer: string, mon: string) => `¡${trainer} saca a ${mon}!`,
    rivalDragged: (mon: string) => `¡${mon} ha sido arrastrado al combate!`,
    playerDragged: (mon: string) => `¡${mon} ha sido arrastrado al combate!`,

    moveUsed: (mon: string, move: string) => `¡${mon} usó ${move}!`,
    fainted: (mon: string) => `¡${mon} se ha debilitado!`,
    superEffective: '¡Es muy eficaz!',
    notVeryEffective: '¡Es poco eficaz!',
    critical: '¡Un golpe crítico!',
    missed: (mon: string) => `¡El ataque de ${mon} ha fallado!`,
    noEffect: (mon: string) => `No afecta a ${mon}…`,
    immuneByAbility: (mon: string, ability: string) => `No afecta a ${mon} gracias a ${ability}.`,
    failed: '¡Pero ha fallado!',
    noTarget: '¡Pero no había ningún objetivo!',
    oneHitKo: '¡Es un KO de un golpe!',
    hitCount: (times: number) => `¡Ha golpeado ${times} veces!`,

    statusInflicted: STATUS_INFLICTED,
    statusCured: STATUS_CURED,
    statusCuredFallback: (mon: string) => `¡${mon} se ha curado de su problema de estado!`,
    teamStatusCured: 'Se han curado los problemas de estado del equipo.',

    statLabels: STAT_LABELS,
    statRose: (stat: string, mon: string, stages: number) =>
      `¡${stat} de ${mon} ${stages >= 3 ? 'ha subido muchísimo' : stages === 2 ? 'ha subido mucho' : 'ha subido'}!`,
    /** «¡La Baya Aslac ha subido la Velocidad de Garchomp!» (las bayas son todas femeninas). */
    berryStatRose: (berry: string, stat: string, mon: string, stages: number) =>
      `¡La ${berry} ha subido ${stages >= 3 ? 'muchísimo ' : stages === 2 ? 'mucho ' : ''}${stat.charAt(0).toLowerCase()}${stat.slice(1)} de ${mon}!`,
    statFell: (stat: string, mon: string, stages: number) =>
      `¡${stat} de ${mon} ${stages >= 3 ? 'ha bajado muchísimo' : stages === 2 ? 'ha bajado mucho' : 'ha bajado'}!`,
    statMaxed: (stat: string, mon: string) => `¡${stat} de ${mon} ha llegado al máximo!`,
    // Ya en +6 o −6, el simulador manda la subida o bajada con 0 fases (Jose, 28/11/2026: decía «ha subido»).
    statWontRise: (stat: string, mon: string) => `¡${stat} de ${mon} ya no puede aumentar más!`,
    statWontFall: (stat: string, mon: string) => `¡${stat} de ${mon} ya no puede disminuir más!`,
    boostsReset: (mon: string) => `¡Los cambios de características de ${mon} han desaparecido!`,
    negativeBoostsReset: (mon: string) => `¡${mon} ha recuperado las características que le habían bajado!`,
    allBoostsReset: 'Todos los cambios de características han desaparecido.',
    boostsCopied: (mon: string) => `¡${mon} ha copiado los cambios de características de su objetivo!`,
    boostsSwapped: (mon: string) => `¡${mon} ha intercambiado los cambios de características con su objetivo!`,
    boostsInverted: (mon: string) => `¡Los cambios de características de ${mon} se han invertido!`,

    weatherStarted: WEATHER_STARTED,
    weatherContinues: WEATHER_CONTINUES,
    weatherEnded: WEATHER_ENDED,
    weatherCleared: 'El clima ha vuelto a la normalidad.',

    abilityActivated: (mon: string, ability: string) => `¡${mon} activa su habilidad ${ability}!`,
    abilityBlocks: (mon: string, ability: string) => `¡${ability} de ${mon} ha bloqueado el efecto!`,
    itemObtained: (mon: string, item: string) => `¡${mon} ha obtenido ${item}!`,
    airBalloonFloats: (mon: string, item: string) => `¡${mon} flota gracias a su ${item}!`,
    itemFrisked: (mon: string, ability: string, item: string) => `¡${ability} de ${mon} ha detectado ${item}!`,
    itemStolen: (mon: string, item: string, from: string) => `¡${mon} le ha robado ${item} a ${from}!`,
    itemRecovered: (mon: string, item: string) => `¡${mon} ha recuperado ${item}!`,
    itemLost: (mon: string, item: string) => `¡${mon} ha perdido ${item}!`,
    itemSpent: (mon: string, item: string) => `¡${item} de ${mon} se ha gastado!`,
    itemWeakenedHit: (mon: string, item: string) => `¡${item} ha reducido el daño que iba a recibir ${mon}!`,
    gemBoosted: (mon: string, item: string) => `¡${item} ha potenciado el movimiento de ${mon}!`,
    focusSashHeld: (mon: string, item: string) => `¡${mon} ha aguantado el golpe con ${item}!`,
    whiteHerbRestored: (mon: string, item: string) => `¡${item} ha restaurado las características de ${mon}!`,
    powerHerbCharged: (mon: string, item: string) => `¡${mon} ha usado ${item} y ataca sin esperar!`,
    airBalloonPopped: (mon: string, item: string) => `¡${item} de ${mon} ha explotado!`,

    cantMove: CANT_MOVE_REASONS,
    cantMoveFallback: (mon: string) => `¡${mon} no puede moverse!`,
    cantMoveTaunt: (mon: string, move: string) => `¡${mon} no puede usar ${move} por la mofa!`,
    mustRecharge: (mon: string) => `¡${mon} necesita recargarse!`,

    turn: (number: number) => `Turno ${number}`,
    playerWon: '¡Has ganado el combate!',
    rivalWon: (trainer: string) => `¡${trainer} ha ganado el combate!`,
    tie: '¡El combate ha terminado en empate!',

    confused: (mon: string) => `¡${mon} está confuso!`,
    confusionEnded: (mon: string) => `¡${mon} ya no está confuso!`,
    confusionActive: (mon: string) => `¡${mon} sigue confuso!`,
    substituteCreated: (mon: string) => `¡${mon} ha creado un sustituto!`,
    substituteTookHit: (mon: string) => `¡El sustituto de ${mon} ha absorbido el daño!`,
    substituteFaded: (mon: string) => `¡El sustituto de ${mon} se ha desvanecido!`,
    effectStarted: (mon: string, effect: string) => `¡${mon} se ve afectado por ${effect}!`,
    seeded: (mon: string) => `¡${mon} ha sido infectado!`,
    /** Canto Mortal (Jose, 25/12/2026): al usarlo y la cuenta de cada fin de turno. */
    perishSongHeard: '¡Todos los Pokémon que han oído la canción se debilitarán en tres turnos!',
    perishCount: (mon: string, count: number) => `¡El contador de Canto Mortal de ${mon} ha bajado a ${count}!`,
    /** No es del juego (N2/B2 no dice nada): aviso de que Muro Mágico evita el drenaje (decisión de Jose). */
    magicGuardBlocksLeechSeed: (ability: string, mon: string, move: string) => `¡${ability} protege a ${mon} de ${move}!`,
    effectEnded: (mon: string, effect: string) => `¡${mon} ya no se ve afectado por ${effect}!`,
    effectActivated: (mon: string, effect: string) => `¡${effect} de ${mon} se ha activado!`,
    protectedItself: (mon: string) => `¡${mon} se ha protegido!`,
    protectedBy: (mon: string, move: string) => `¡${mon} se ha protegido con ${move}!`,
    preparing: (mon: string, move: string) => `¡${mon} se prepara para usar ${move}!`,
    heatingBeak: (mon: string) => `¡${mon} empieza a calentar su pico!`,
    settingShellTrap: (mon: string) => `¡${mon} ha preparado una trampa!`,
    magicCoat: (mon: string) => `¡${mon} se ha cubierto con una capa mágica!`,
    awaitingSnatch: (mon: string) => `¡${mon} espera a que su rival haga un movimiento!`,
    bracing: (mon: string) => `¡${mon} se concentra!`,
    destinyBond: (mon: string) => `¡${mon} quiere llevarse a su rival consigo!`,
    sideEffectStarted: (effect: string, team: string) => `¡${effect} afecta a ${team}!`,
    sideEffectEnded: (effect: string, team: string) => `¡El efecto de ${effect} sobre ${team} ha terminado!`,
    fieldEffectStarted: (effect: string) => `¡${effect} afecta a todo el campo!`,
    fieldEffectEnded: (effect: string) => `¡El efecto de ${effect} sobre el campo ha terminado!`,
    transformed: (mon: string, target: string) => `¡${mon} se ha transformado en ${target}!`,
    formChanged: (mon: string) => `¡${mon} ha cambiado de forma!`,
    /** Mutatipo, Cambio Color, Anegar… (Jose, 15/12/2026). */
    typeChanged: (mon: string, types: string) => `¡${mon} ha cambiado a tipo ${types}!`,
    // Gen 7 (Daily Battle Tree). Textos provisionales: falta contrastarlos con capturas de USUM en español (ARBOL-BATALLA.md, K1).
    megaEvolved: (mon: string, mega: string) => `¡${mon} ha megaevolucionado en ${mega}!`,
    zPower: (mon: string) => `¡${mon} se rodea de Poder Z!`,
    zBroken: (mon: string) => `¡${mon} no ha podido protegerse del todo!`,

    damageSources: DAMAGE_SOURCES,
    damageFromItem: (mon: string, item: string) => `¡${mon} ha perdido PS por ${item}!`,
    damageFromAbility: (mon: string, ability: string) => `¡${mon} ha perdido PS por ${ability}!`,
    healed: (mon: string) => `¡${mon} ha recuperado PS!`,
    healedByItem: (mon: string, item: string) => `¡${mon} ha recuperado PS con ${item}!`,
    healedByAbility: (mon: string, ability: string) => `¡${mon} ha recuperado PS gracias a ${ability}!`,
    drained: (mon: string) => `¡Se han drenado PS a ${mon}!`,
    wishCameTrue: (mon: string) => `¡El deseo se ha cumplido para ${mon}!`,
  },
} as const
