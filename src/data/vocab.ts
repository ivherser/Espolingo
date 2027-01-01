export interface Card { id: string; word: string; definition: string; example: string }
export interface VocabTopic { id: string; title: string; cards: Card[] }

const c = (topic: string, word: string, definition: string, example: string): Card =>
  ({ id: `${topic}-${word}`, word, definition, example })

export const vocab: VocabTopic[] = [
  { id: 'verbos', title: 'Verbos precisos', cards: [
    c('verbos', 'constatar', 'Comprobar un hecho y dejar constancia de él.', 'Constató que la puerta estaba cerrada.'),
    c('verbos', 'soslayar', 'Pasar por alto algo o evitar tratarlo.', 'Soslayó la pregunta incómoda.'),
    c('verbos', 'esgrimir', 'Usar algo como argumento o defensa.', 'Esgrimió su experiencia para el puesto.'),
    c('verbos', 'dilucidar', 'Aclarar o resolver una duda.', 'Hay que dilucidar quién pagó.'),
    c('verbos', 'menoscabar', 'Disminuir el valor o la importancia de algo.', 'Eso menoscaba su credibilidad.'),
    c('verbos', 'subsanar', 'Reparar o remediar un error o defecto.', 'Subsanaron el fallo en dos días.'),
    c('verbos', 'propiciar', 'Favorecer que algo ocurra.', 'El calor propicia las tormentas.'),
    c('verbos', 'inquirir', 'Preguntar o averiguar con interés.', 'Inquirió por el paradero del paquete.'),
    c('verbos', 'rehuir', 'Evitar o esquivar algo o a alguien.', 'Rehúye las discusiones.'),
    c('verbos', 'zanjar', 'Resolver un asunto de forma definitiva.', 'Zanjó el debate con una frase.'),
    c('verbos', 'avalar', 'Respaldar o garantizar algo.', 'Los datos avalan su teoría.'),
    c('verbos', 'desestimar', 'Rechazar o no tener en cuenta.', 'Desestimaron la propuesta.'),
  ]},
  { id: 'adjetivos', title: 'Adjetivos precisos', cards: [
    c('adjetivos', 'efímero', 'Que dura muy poco tiempo.', 'Fue una fama efímera.'),
    c('adjetivos', 'prolijo', 'Demasiado largo o detallado; también, cuidadoso.', 'Un informe prolijo de cien páginas.'),
    c('adjetivos', 'escueto', 'Breve y sin rodeos.', 'Respondió con un escueto «no».'),
    c('adjetivos', 'tangencial', 'Que toca algo solo de pasada, secundario.', 'Es un asunto tangencial.'),
    c('adjetivos', 'fehaciente', 'Que prueba algo de forma indudable.', 'No hay prueba fehaciente.'),
    c('adjetivos', 'inherente', 'Que forma parte de algo por naturaleza.', 'El riesgo es inherente al oficio.'),
    c('adjetivos', 'palmario', 'Claro y evidente.', 'Es un error palmario.'),
    c('adjetivos', 'somero', 'Superficial, ligero, sin profundizar.', 'Hizo un análisis somero.'),
    c('adjetivos', 'dirimente', 'Que resuelve o decide una disputa.', 'Su voto fue dirimente.'),
    c('adjetivos', 'acuciante', 'Urgente, que apremia.', 'Hay una necesidad acuciante de agua.'),
    c('adjetivos', 'grato', 'Agradable, que gusta.', 'Fue una visita grata.'),
    c('adjetivos', 'luctuoso', 'Relativo al luto o la muerte.', 'Un suceso luctuoso.'),
  ]},
  { id: 'conectores', title: 'Conectores para escribir mejor', cards: [
    c('conectores', 'sin embargo', 'Contraste: introduce algo que se opone a lo anterior.', 'Llovía; sin embargo, salimos.'),
    c('conectores', 'por tanto', 'Consecuencia lógica de lo dicho.', 'No hay datos; por tanto, no concluimos.'),
    c('conectores', 'en cambio', 'Contraste entre dos cosas.', 'Él es alto; su hermano, en cambio, es bajo.'),
    c('conectores', 'de hecho', 'Refuerza o confirma lo anterior con un dato.', 'Es caro; de hecho, es el más caro.'),
    c('conectores', 'en suma', 'Resume y cierra.', 'En suma, salió bien.'),
    c('conectores', 'a saber', 'Introduce una explicación o lista concreta.', 'Faltan tres cosas, a saber: pan, leche y huevos.'),
    c('conectores', 'en lo que respecta a', 'Introduce el tema del que se va a hablar.', 'En lo que respecta al precio, es justo.'),
    c('conectores', 'habida cuenta de', 'Teniendo en cuenta.', 'Habida cuenta del frío, nos quedamos.'),
    c('conectores', 'so pena de', 'Bajo la amenaza de un castigo.', 'Prohibido aparcar so pena de multa.'),
    c('conectores', 'en aras de', 'En favor o en beneficio de algo.', 'Lo hizo en aras de la claridad.'),
    c('conectores', 'a fin de cuentas', 'Al final, en conclusión.', 'A fin de cuentas, era verdad.'),
    c('conectores', 'por ende', 'Por tanto, en consecuencia (formal).', 'No estudió; por ende, suspendió.'),
  ]},
  { id: 'confundibles', title: 'Palabras que se confunden', cards: [
    c('confundibles', 'actitud / aptitud', 'Actitud: disposición. Aptitud: capacidad.', 'Tiene aptitud para el dibujo y buena actitud.'),
    c('confundibles', 'infligir / infringir', 'Infligir: causar un daño. Infringir: incumplir una norma.', 'Infringió la ley e infligió un daño.'),
    c('confundibles', 'especie / especia', 'Especie: clase. Especia: condimento.', 'Una especia de la especie del comino.'),
    c('confundibles', 'prever / proveer', 'Prever: ver antes. Proveer: suministrar.', 'Prevé lluvia; provee de paraguas.'),
    c('confundibles', 'absorber / absolver', 'Absorber: chupar. Absolver: perdonar o declarar inocente.', 'La esponja absorbe; el juez absuelve.'),
    c('confundibles', 'consciente / consiente', 'Consciente: que se da cuenta. Consiente: que permite.', 'Es consciente y no lo consiente.'),
    c('confundibles', 'desecho / deshecho', 'Desecho: residuo. Deshecho: desarmado o agotado.', 'Tiró el desecho; quedó deshecho.'),
    c('confundibles', 'ingente', 'Enorme, muy grande en cantidad.', 'Una cantidad ingente de dinero.'),
    c('confundibles', 'esotérico / exotérico', 'Esotérico: oculto, para iniciados. Exotérico: común, accesible.', 'Un saber esotérico frente a uno exotérico.'),
    c('confundibles', 'bimensual / bimestral', 'Bimensual: dos veces al mes. Bimestral: cada dos meses.', 'Revista bimestral: seis al año.'),
    c('confundibles', 'sendos', 'Uno para cada uno (no «grandes»).', 'Llevaban sendos paraguas: uno cada uno.'),
    c('confundibles', 'eventualmente', 'Si se da el caso; no significa «finalmente».', 'Eventualmente podría llover.'),
  ]},
]
