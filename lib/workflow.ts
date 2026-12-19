/**
 * The identification workflow, described as data for the admin diagram at
 * /admin/workflow (components/workflow-diagram.tsx).
 *
 * Numbers are never typed here. Every limit, timeout and model setting is read
 * from lib/pipeline-config.ts, the same object the pipeline runs on, so the
 * diagram cannot show a value the code does not use.
 *
 * What IS written by hand is the prose: what a step does, what it sends, what
 * happens when it fails. When you change a step's behaviour, change its entry
 * here in the same commit.
 *
 * Spanish is Mexican Professional Spanish (es-MX).
 */
import { PIPELINE } from "./pipeline-config";

export interface Text {
  en: string;
  es: string;
}

/** Where a step runs. Drives the tag on each stage and the legend. */
export type Where = "browser" | "server" | "external" | "storage" | "people";

/** A service the status route can probe. See app/api/admin/status/route.ts. */
export type ServiceId =
  | "clerk"
  | "rateLimit"
  | "inaturalist"
  | "nominatim"
  | "openMeteo"
  | "openai"
  | "gbif"
  | "enciclovida"
  | "blob"
  | "neon"
  | "sentry";

export type IconId =
  | "camera"
  | "pin"
  | "shrink"
  | "shield"
  | "stopwatch"
  | "fileCheck"
  | "leaf"
  | "globe"
  | "mountain"
  | "eye"
  | "tree"
  | "book"
  | "image"
  | "lock"
  | "database"
  | "reply"
  | "clipboard"
  | "check"
  | "edit"
  | "x"
  | "grid"
  | "link";

export interface Limit {
  label: Text;
  value: Text;
}

export interface WorkflowNode {
  id: string;
  icon: IconId;
  title: Text;
  /** One short line under the title. */
  meta: Text;
  where: Where;
  service?: ServiceId;
  what: Text;
  sends?: Text;
  returns?: Text;
  limits?: Limit[];
  onFail?: Text;
  /** Repo-relative paths of the code that implements the step. */
  code: string[];
  /** The flow stops here (a rejected observation). */
  terminal?: boolean;
}

export interface WorkflowStage {
  id: string;
  title: Text;
  where: Where;
  /**
   * sequence: steps run one after another, drawn inside one card.
   * parallel: steps run at the same time, drawn side by side.
   */
  layout: "sequence" | "parallel";
  /** Shown on the connector that leads into this stage. */
  entry?: Text;
  nodes: WorkflowNode[];
  /** For parallel stages: indexes of the nodes that continue to the next stage. Default: all. */
  continues?: number[];
}

// ── Formatting helpers ────────────────────────────────────────────────

const same = (value: string): Text => ({ en: value, es: value });

const seconds = (ms: number): Text => same(`${ms / 1000} s`);

const minutes = (ms: number): number => ms / 60_000;

/** 1500 -> "1,500". The same in both languages (Mexico uses the comma too). */
const thousands = (n: number): string => n.toLocaleString("en-US");

const megabytes = (bytes: number): string => `${bytes / (1024 * 1024)} MB`;

const TIMEOUT: Text = { en: "Timeout", es: "Tiempo de espera" };

const {
  upload,
  identify,
  inaturalist,
  nominatim,
  elevation,
  vision,
  gbif,
  enciclovida,
  storage,
  imageProxy,
  rateLimit,
} = PIPELINE;

const identifyWindow = minutes(identify.rateLimitWindowMs);
const storeTimeoutSeconds = rateLimit.storeTimeoutMs / 1000;
const proxyWindowSeconds = imageProxy.rateLimitWindowMs / 1000;

// ── The workflow ──────────────────────────────────────────────────────

export const WORKFLOW: WorkflowStage[] = [
  {
    id: "capture",
    title: { en: "Capture", es: "Captura" },
    where: "browser",
    layout: "sequence",
    nodes: [
      {
        id: "capture.photo",
        icon: "camera",
        title: { en: "Photo", es: "Foto" },
        meta: { en: "Camera or file", es: "Cámara o archivo" },
        where: "browser",
        what: {
          en: "A signed-in member takes a photo with the device camera or picks a file. JPEG, PNG, WebP and HEIC are accepted.",
          es: "Un miembro con sesión iniciada toma una foto con la cámara del dispositivo o elige un archivo. Se aceptan JPEG, PNG, WebP y HEIC.",
        },
        limits: [
          {
            label: { en: "Largest file", es: "Archivo más grande" },
            value: same(megabytes(upload.maxFileBytes)),
          },
        ],
        onFail: {
          en: "Other file types and larger files are refused in the browser with a message. Nothing is sent.",
          es: "Otros tipos de archivo y los archivos más grandes se rechazan en el navegador con un mensaje. No se envía nada.",
        },
        code: ["components/capture-area.tsx"],
      },
      {
        id: "capture.metadata",
        icon: "pin",
        title: { en: "Read metadata", es: "Leer metadatos" },
        meta: { en: "GPS, date, camera", es: "GPS, fecha, cámara" },
        where: "browser",
        what: {
          en: "Before the photo is changed, the browser reads what the file says about itself: GPS position, date taken, camera make and model. When the photo has no GPS, the device location or a place the member searches for is used instead.",
          es: "Antes de modificar la foto, el navegador lee lo que el archivo dice de sí mismo: posición GPS, fecha de captura, marca y modelo de la cámara. Si la foto no trae GPS, se usa la ubicación del dispositivo o un lugar que el miembro busca.",
        },
        returns: {
          en: "Coordinates and where they came from, date taken, camera make and model",
          es: "Coordenadas y su origen, fecha de captura, marca y modelo de la cámara",
        },
        onFail: {
          en: "With no coordinates at all, the regional context stage is skipped and the model identifies from the photo alone.",
          es: "Si no hay coordenadas, se omite la etapa de contexto regional y el modelo identifica solo con la foto.",
        },
        code: [
          "lib/exif.ts",
          "hooks/use-geolocation.ts",
          "app/(protected)/identify/page.tsx",
        ],
      },
      {
        id: "capture.encode",
        icon: "shrink",
        title: { en: "Resize and re-encode", es: "Reducir y recodificar" },
        meta: same(`≤ ${upload.maxDimensionPx} px · JPEG`),
        where: "browser",
        what: {
          en: "The photo is scaled so its longest side fits the limit and is re-encoded as JPEG. Re-encoding drops the metadata embedded in the file, so GPS tags never travel inside the image.",
          es: "La foto se escala para que su lado más largo quepa en el límite y se recodifica como JPEG. Al recodificar se eliminan los metadatos incrustados, así que las etiquetas GPS nunca viajan dentro de la imagen.",
        },
        limits: [
          {
            label: { en: "Longest side", es: "Lado más largo" },
            value: same(`${upload.maxDimensionPx} px`),
          },
          {
            label: {
              en: "Encoded size ceiling",
              es: "Tope del tamaño codificado",
            },
            value: {
              en: `${thousands(upload.maxChars)} characters`,
              es: `${thousands(upload.maxChars)} caracteres`,
            },
          },
          {
            label: {
              en: "JPEG quality, tried in order",
              es: "Calidad JPEG, en orden",
            },
            value: same(upload.jpegQualitySteps.join(" → ")),
          },
        ],
        onFail: {
          en: "If the image cannot be brought under the ceiling at the lowest quality, the upload is refused with a message. The ceiling exists because the host rejects request bodies over 4.5 MB before the app runs.",
          es: "Si la imagen no logra quedar bajo el tope con la calidad más baja, la carga se rechaza con un mensaje. El tope existe porque el servidor rechaza solicitudes de más de 4.5 MB antes de que la aplicación se ejecute.",
        },
        code: ["lib/exif.ts"],
      },
    ],
  },

  {
    id: "gate",
    title: { en: "Gate", es: "Acceso" },
    where: "server",
    layout: "sequence",
    entry: same("POST /api/identify"),
    nodes: [
      {
        id: "gate.session",
        icon: "shield",
        title: { en: "Session", es: "Sesión" },
        meta: same("Clerk"),
        where: "server",
        service: "clerk",
        what: {
          en: "The middleware turns away signed-out requests before the route runs. The route then checks the session a second time.",
          es: "El middleware rechaza las solicitudes sin sesión antes de que la ruta se ejecute. Después, la ruta verifica la sesión por segunda vez.",
        },
        onFail: {
          en: "Signed-out requests get a 404 from the middleware, or a 401 from the route if they reach it.",
          es: "Las solicitudes sin sesión reciben un 404 del middleware, o un 401 de la ruta si llegan a ella.",
        },
        code: ["middleware.ts", "app/api/identify/route.ts"],
      },
      {
        id: "gate.rate",
        icon: "stopwatch",
        title: { en: "Rate limit", es: "Límite de solicitudes" },
        meta: same(`${identify.rateLimitMax} / ${identifyWindow} min`),
        where: "server",
        service: "rateLimit",
        what: {
          en: `Each member may run ${identify.rateLimitMax} identifications every ${identifyWindow} minutes. The count is kept in the app's own Neon Postgres database as a sliding window, so it holds across server instances. The member's id is stored only as a keyed one-way hash. A counter is removed once its window has passed, the next time any request is counted.`,
          es: `Cada miembro puede hacer ${identify.rateLimitMax} identificaciones cada ${identifyWindow} minutos. El conteo se guarda en la base de datos Neon Postgres de la propia aplicación como ventana deslizante, así que se respeta entre instancias del servidor. El id del miembro se guarda solo como un hash irreversible con clave. Cada contador se elimina una vez que termina su ventana, la siguiente vez que se cuenta una solicitud.`,
        },
        sends: {
          en: "A keyed one-way hash of the member's user id",
          es: "Un hash irreversible con clave del id de usuario del miembro",
        },
        onFail: {
          en: `Over the limit: 429 with the time to wait. If the database does not answer within ${storeTimeoutSeconds} seconds, counting falls back to memory on that one instance, and the fallback is logged as an error and reported to Sentry.`,
          es: `Si se rebasa el límite: 429 con el tiempo de espera. Si la base de datos no responde en ${storeTimeoutSeconds} segundos, el conteo pasa a la memoria de esa instancia, y el cambio se registra como error y se reporta a Sentry.`,
        },
        code: ["lib/rate-limit.ts", "app/api/identify/route.ts"],
      },
      {
        id: "gate.validate",
        icon: "fileCheck",
        title: { en: "Validate", es: "Validar" },
        meta: { en: "Type and size", es: "Tipo y tamaño" },
        where: "server",
        what: {
          en: "The first bytes of the image must be JPEG, PNG, WebP or HEIC. Field notes are cut to a fixed length before they can reach the model.",
          es: "Los primeros bytes de la imagen deben ser JPEG, PNG, WebP o HEIC. Las notas de campo se recortan a una longitud fija antes de llegar al modelo.",
        },
        limits: [
          {
            label: { en: "Field notes kept", es: "Notas de campo conservadas" },
            value: {
              en: `${upload.maxNotesChars} characters`,
              es: `${upload.maxNotesChars} caracteres`,
            },
          },
        ],
        onFail: {
          en: "400 with a message naming the accepted formats.",
          es: "400 con un mensaje que indica los formatos aceptados.",
        },
        code: ["app/api/identify/route.ts"],
      },
    ],
  },

  {
    id: "context",
    title: { en: "Regional context", es: "Contexto regional" },
    where: "external",
    layout: "parallel",
    entry: {
      en: "if there are coordinates · in parallel",
      es: "si hay coordenadas · en paralelo",
    },
    nodes: [
      {
        id: "context.inaturalist",
        icon: "leaf",
        title: same("iNaturalist"),
        meta: {
          en: `${inaturalist.radiusKm} km · research grade`,
          es: `${inaturalist.radiusKm} km · grado de investigación`,
        },
        where: "external",
        service: "inaturalist",
        what: {
          en: `Asks which vertebrate species have research-grade observations near the photo. The ${inaturalist.promptSpecies} most observed are handed to the model as a regional field guide. The radius is tight on purpose: it surfaces local endemics instead of widespread species.`,
          es: `Consulta qué especies de vertebrados tienen observaciones con grado de investigación cerca de la foto. Las ${inaturalist.promptSpecies} más observadas se entregan al modelo como guía de campo regional. El radio es reducido a propósito: destaca las especies endémicas locales en lugar de las de amplia distribución.`,
        },
        sends: {
          en: "Coordinates, to four decimals",
          es: "Coordenadas, con cuatro decimales",
        },
        returns: {
          en: "Species names with their observation counts",
          es: "Nombres de especies con su número de observaciones",
        },
        limits: [
          {
            label: { en: "Radius", es: "Radio" },
            value: same(`${inaturalist.radiusKm} km`),
          },
          {
            label: { en: "Species requested", es: "Especies solicitadas" },
            value: same(String(inaturalist.maxSpecies)),
          },
          {
            label: {
              en: "Species passed to the model",
              es: "Especies entregadas al modelo",
            },
            value: same(String(inaturalist.promptSpecies)),
          },
          { label: TIMEOUT, value: seconds(inaturalist.timeoutMs) },
        ],
        onFail: {
          en: "The model identifies without a regional list. The failure is logged and reported to Sentry.",
          es: "El modelo identifica sin lista regional. La falla se registra y se reporta a Sentry.",
        },
        code: ["lib/inaturalist.ts"],
      },
      {
        id: "context.nominatim",
        icon: "globe",
        title: same("Nominatim"),
        meta: { en: "Place name", es: "Nombre del lugar" },
        where: "external",
        service: "nominatim",
        what: {
          en: "OpenStreetMap's geocoder turns the coordinates into a place name, which is given to the model and saved with the observation. The same service finds coordinates when a member searches for a place.",
          es: "El geocodificador de OpenStreetMap convierte las coordenadas en un nombre de lugar, que se entrega al modelo y se guarda con la observación. El mismo servicio encuentra coordenadas cuando un miembro busca un lugar.",
        },
        sends: {
          en: "Coordinates, to four decimals",
          es: "Coordenadas, con cuatro decimales",
        },
        returns: {
          en: "Locality, municipality, state and country",
          es: "Localidad, municipio, estado y país",
        },
        limits: [{ label: TIMEOUT, value: seconds(nominatim.timeoutMs) }],
        onFail: {
          en: "The observation is saved without a place name. The failure is logged and reported to Sentry.",
          es: "La observación se guarda sin nombre de lugar. La falla se registra y se reporta a Sentry.",
        },
        code: ["lib/nominatim.ts", "app/api/geocode/route.ts"],
      },
      {
        id: "context.elevation",
        icon: "mountain",
        title: same("Open-Meteo"),
        meta: { en: "Elevation", es: "Elevación" },
        where: "external",
        service: "openMeteo",
        what: {
          en: "Looks up the elevation of the spot. Elevation narrows the candidates in mountain country, where species change with altitude.",
          es: "Consulta la elevación del sitio. La elevación reduce los candidatos en zonas de montaña, donde las especies cambian con la altitud.",
        },
        sends: {
          en: "Coordinates, to four decimals",
          es: "Coordenadas, con cuatro decimales",
        },
        returns: {
          en: "Metres above sea level",
          es: "Metros sobre el nivel del mar",
        },
        limits: [{ label: TIMEOUT, value: seconds(elevation.timeoutMs) }],
        onFail: {
          en: "The model identifies without elevation. The failure is logged and reported to Sentry.",
          es: "El modelo identifica sin elevación. La falla se registra y se reporta a Sentry.",
        },
        code: ["lib/elevation.ts"],
      },
    ],
  },

  {
    id: "identify",
    title: { en: "Identification", es: "Identificación" },
    where: "external",
    layout: "parallel",
    nodes: [
      {
        id: "identify.vision",
        icon: "eye",
        title: same("GPT-4o Vision"),
        meta: {
          en: `detail ${vision.detail} · ${thousands(vision.maxTokens)} tokens · temp ${vision.temperature}`,
          es: `detalle ${vision.detail} · ${thousands(vision.maxTokens)} tokens · temp ${vision.temperature}`,
        },
        where: "external",
        service: "openai",
        what: {
          en: "One call to OpenAI. The model sees the photo together with everything gathered so far and answers with structured JSON. When the photo shows no identifiable animal, it answers with an explanation and a suggestion instead.",
          es: "Una sola llamada a OpenAI. El modelo ve la foto junto con todo lo reunido hasta ese momento y responde con JSON estructurado. Si la foto no muestra un animal identificable, responde con una explicación y una sugerencia.",
        },
        sends: {
          en: "The photo, coordinates, place name, elevation, the member's field notes and the regional species list",
          es: "La foto, las coordenadas, el nombre del lugar, la elevación, las notas de campo del miembro y la lista regional de especies",
        },
        returns: {
          en: "Species and confidence, taxonomy, ecology, geography, conservation, similar species, descriptions in English and Spanish, and the photo's orientation",
          es: "Especie y nivel de confianza, taxonomía, ecología, geografía, conservación, especies similares, descripciones en inglés y español, y la orientación de la foto",
        },
        limits: [
          { label: { en: "Model", es: "Modelo" }, value: same(vision.model) },
          {
            label: { en: "Image detail", es: "Detalle de imagen" },
            value: same(vision.detail),
          },
          {
            label: { en: "Longest answer", es: "Respuesta más larga" },
            value: same(`${thousands(vision.maxTokens)} tokens`),
          },
          {
            label: { en: "Temperature", es: "Temperatura" },
            value: same(String(vision.temperature)),
          },
        ],
        onFail: {
          en: "This is the one step with no fallback. If the call fails, the request ends with a 500 and nothing is saved.",
          es: "Este es el único paso sin alternativa. Si la llamada falla, la solicitud termina con un 500 y no se guarda nada.",
        },
        code: ["lib/openai.ts"],
      },
    ],
  },

  {
    id: "verify",
    title: { en: "Verification", es: "Verificación" },
    where: "external",
    layout: "parallel",
    entry: {
      en: "scientific name · in parallel",
      es: "nombre científico · en paralelo",
    },
    nodes: [
      {
        id: "verify.gbif",
        icon: "tree",
        title: same("GBIF"),
        meta: { en: "Taxonomy · IUCN", es: "Taxonomía · UICN" },
        where: "external",
        service: "gbif",
        what: {
          en: "Matches the scientific name against the GBIF backbone. When it matches, GBIF's taxonomy and IUCN category replace the model's own, because GBIF's are verified.",
          es: "Busca el nombre científico en la taxonomía de referencia de GBIF. Si coincide, la taxonomía y la categoría de la UICN de GBIF sustituyen a las del modelo, porque las de GBIF están verificadas.",
        },
        sends: { en: "The scientific name", es: "El nombre científico" },
        returns: {
          en: "Verified taxonomy, IUCN category, distributions and vernacular names",
          es: "Taxonomía verificada, categoría de la UICN, distribuciones y nombres comunes",
        },
        limits: [
          {
            label: {
              en: "Timeout, per request",
              es: "Tiempo de espera, por solicitud",
            },
            value: seconds(gbif.timeoutMs),
          },
        ],
        onFail: {
          en: "The model's taxonomy and conservation status are kept. A name GBIF does not know is a normal answer; anything else is logged and reported to Sentry.",
          es: "Se conservan la taxonomía y el estado de conservación del modelo. Que GBIF no conozca un nombre es una respuesta normal; cualquier otra falla se registra y se reporta a Sentry.",
        },
        code: ["lib/gbif.ts"],
      },
      {
        id: "verify.enciclovida",
        icon: "book",
        title: same("EncicloVida"),
        meta: same("CONABIO · NOM-059"),
        where: "external",
        service: "enciclovida",
        what: {
          en: "Looks the species up in CONABIO's EncicloVida for what only a Mexican source knows: endemic, native or exotic; its NOM-059-SEMARNAT protection category; Spanish and indigenous-language names. CONABIO's Spanish common name replaces the model's.",
          es: "Busca la especie en EncicloVida de CONABIO para obtener lo que solo una fuente mexicana conoce: si es endémica, nativa o exótica; su categoría de protección en la NOM-059-SEMARNAT; sus nombres en español y en lenguas indígenas. El nombre común en español de CONABIO sustituye al del modelo.",
        },
        sends: { en: "The scientific name", es: "El nombre científico" },
        returns: {
          en: "Distribution type, NOM-059 category, common names, a CONABIO photo and a Wikipedia summary",
          es: "Tipo de distribución, categoría en la NOM-059, nombres comunes, una foto de CONABIO y un resumen de Wikipedia",
        },
        limits: [
          {
            label: {
              en: "Timeout, per request",
              es: "Tiempo de espera, por solicitud",
            },
            value: seconds(enciclovida.timeoutMs),
          },
        ],
        onFail: {
          en: "The result is shown without Mexican status. Search terms must use + for spaces: the gateway answers 502 to an encoded space.",
          es: "El resultado se muestra sin el estatus en México. Los términos de búsqueda deben usar + en lugar de espacios: el servidor responde 502 ante un espacio codificado.",
        },
        code: ["lib/enciclovida.ts"],
      },
    ],
  },

  {
    id: "store",
    title: { en: "Storage", es: "Almacenamiento" },
    where: "storage",
    layout: "sequence",
    nodes: [
      {
        id: "store.compress",
        icon: "image",
        title: { en: "Compress", es: "Comprimir" },
        meta: same(
          `JPEG ${storage.jpegQuality} · ≤ ${storage.maxDimensionPx} px`,
        ),
        where: "server",
        what: {
          en: "The server re-encodes the image with sharp before storing it. Images are never enlarged.",
          es: "El servidor recodifica la imagen con sharp antes de guardarla. Las imágenes nunca se amplían.",
        },
        limits: [
          {
            label: { en: "JPEG quality", es: "Calidad JPEG" },
            value: same(String(storage.jpegQuality)),
          },
          {
            label: { en: "Longest side", es: "Lado más largo" },
            value: same(`${storage.maxDimensionPx} px`),
          },
        ],
        code: ["lib/blob.ts"],
      },
      {
        id: "store.blob",
        icon: "lock",
        title: same("Vercel Blob"),
        meta: { en: "Private", es: "Privado" },
        where: "storage",
        service: "blob",
        what: {
          en: "The photo is stored with private access. Its address is long and random, and the browser never fetches it directly.",
          es: "La foto se guarda con acceso privado. Su dirección es larga y aleatoria, y el navegador nunca la consulta directamente.",
        },
        limits: [
          {
            label: { en: "Access", es: "Acceso" },
            value: same(storage.access),
          },
        ],
        onFail: {
          en: "The member still receives the identification, but the observation is not saved.",
          es: "El miembro recibe la identificación, pero la observación no se guarda.",
        },
        code: ["lib/blob.ts"],
      },
      {
        id: "store.neon",
        icon: "database",
        title: same("Neon Postgres"),
        meta: { en: "Saved as pending", es: "Se guarda como pendiente" },
        where: "storage",
        service: "neon",
        what: {
          en: "One row in the observations table holds everything: the identification, the enrichment, the location, the field notes. Every new row starts as pending.",
          es: "Una fila en la tabla de observaciones contiene todo: la identificación, el enriquecimiento, la ubicación y las notas de campo. Toda fila nueva empieza como pendiente.",
        },
        onFail: {
          en: "The member still receives the identification, but the observation is not saved and gets no id. The page says so, so the member does not assume it was kept.",
          es: "El miembro recibe la identificación, pero la observación no se guarda y no recibe id. La página lo indica, para que el miembro no suponga que se conservó.",
        },
        code: ["lib/db/schema.ts", "app/api/identify/route.ts"],
      },
      {
        id: "store.respond",
        icon: "reply",
        title: { en: "Result", es: "Resultado" },
        meta: { en: "Back to the member", es: "De vuelta al miembro" },
        where: "browser",
        what: {
          en: "The identification, the verified data and the new observation's id go back to the browser, where they are shown in tabs.",
          es: "La identificación, los datos verificados y el id de la nueva observación regresan al navegador, donde se muestran en pestañas.",
        },
        limits: [
          {
            label: {
              en: "Time allowed for the whole request",
              es: "Tiempo permitido para toda la solicitud",
            },
            value: same(`${identify.maxDurationSeconds} s`),
          },
        ],
        code: ["app/api/identify/route.ts", "components/result-tabs.tsx"],
      },
    ],
  },

  {
    id: "review",
    title: { en: "Review", es: "Revisión" },
    where: "people",
    layout: "parallel",
    entry: { en: "waits for a person", es: "espera a una persona" },
    nodes: [
      {
        id: "review.queue",
        icon: "clipboard",
        title: { en: "Review queue", es: "Cola de revisión" },
        meta: same("/review"),
        where: "people",
        what: {
          en: "Reviewers and admins see the pending observations, oldest first, fifty at a time. Until someone decides, an observation is visible only to its author and to them.",
          es: "Los revisores y administradores ven las observaciones pendientes, de la más antigua a la más reciente, en grupos de cincuenta. Hasta que alguien decide, una observación solo es visible para su autor y para ellos.",
        },
        onFail: {
          en: "An observation that has already been decided cannot be decided again: the second attempt gets a 409.",
          es: "Una observación que ya fue decidida no se puede decidir otra vez: el segundo intento recibe un 409.",
        },
        code: [
          "app/(protected)/review/page.tsx",
          "components/review-queue.tsx",
          "app/api/review/route.ts",
        ],
      },
    ],
  },

  {
    id: "decision",
    title: { en: "Decision", es: "Decisión" },
    where: "people",
    layout: "parallel",
    continues: [0, 1],
    nodes: [
      {
        id: "decision.approve",
        icon: "check",
        title: { en: "Approve", es: "Aprobar" },
        meta: { en: "Published as identified", es: "Se publica tal cual" },
        where: "people",
        what: {
          en: "The reviewer agrees with the identification. The queue shows the names and both descriptions that will be published and asks for confirmation; then the observation becomes approved and public. A reviewer can take a published observation down again from its page, which sends it back to the queue.",
          es: "El revisor está de acuerdo con la identificación. La lista muestra los nombres y las dos descripciones que se publicarán y pide confirmación; después la observación pasa a aprobada y se hace pública. Un revisor puede retirar una observación publicada desde su página, lo que la regresa a la lista.",
        },
        onFail: {
          en: "If another reviewer has already decided, the action is refused with a 409 and nothing changes.",
          es: "Si otro revisor ya tomó la decisión, la acción se rechaza con un 409 y nada cambia.",
        },
        code: ["app/api/review/[id]/route.ts"],
      },
      {
        id: "decision.correct",
        icon: "edit",
        title: { en: "Correct, then approve", es: "Corregir y aprobar" },
        meta: {
          en: "The AI's answer is kept",
          es: "Se conserva la respuesta de la IA",
        },
        where: "people",
        what: {
          en: "The reviewer fixes the common name, the Spanish name, the scientific name or the breed. Before anything is overwritten, the AI's original answer is copied aside, once, so the correction can always be compared with it. When the species itself changes, the public page shows the reviewer's names and leaves out the AI's description and ecology, which were written about a different animal.",
          es: "El revisor corrige el nombre común, el nombre en español, el nombre científico o la raza. Antes de sobrescribir, la respuesta original de la IA se copia aparte, una sola vez, para que la corrección siempre pueda compararse con ella. Cuando cambia la especie, la página pública muestra los nombres del revisor y omite la descripción y la ecología de la IA, que se escribieron sobre otro animal.",
        },
        code: ["app/api/review/[id]/route.ts", "docs/APPROVAL-WORKFLOW.md"],
      },
      {
        id: "decision.reject",
        icon: "x",
        title: { en: "Reject", es: "Rechazar" },
        meta: { en: "Stays private", es: "Permanece privada" },
        where: "people",
        terminal: true,
        what: {
          en: "The observation is marked rejected and never reaches the gallery. The reviewer has to say why, and the member reads that reason on their own observation page.",
          es: "La observación se marca como rechazada y nunca llega a la galería. El revisor debe explicar el motivo, y el miembro lo lee en la página de su propia observación.",
        },
        onFail: {
          en: "A rejection without notes is refused with a 400.",
          es: "Un rechazo sin notas se rechaza con un 400.",
        },
        code: ["app/api/review/[id]/route.ts"],
      },
    ],
  },

  {
    id: "publish",
    title: { en: "Publication", es: "Publicación" },
    where: "server",
    layout: "sequence",
    entry: { en: "approved only", es: "solo aprobadas" },
    nodes: [
      {
        id: "publish.gallery",
        icon: "grid",
        title: { en: "Public gallery", es: "Galería pública" },
        meta: same("/observations"),
        where: "server",
        what: {
          en: "The gallery reads approved rows only, and anyone can open an approved observation without an account. One that is pending or rejected opens only for the member who submitted it and for reviewers; everyone else gets the same not-found page as for an id that does not exist. They show the photo, the identification, the place and coordinates, the elevation, the date and camera, and the field notes, but never who submitted it.",
          es: "La galería lee solo las filas aprobadas, y cualquier persona puede abrir una observación aprobada sin cuenta. Una pendiente o rechazada solo se abre para el miembro que la envió y para los revisores; los demás reciben la misma página de no encontrado que para un id inexistente. Muestran la foto, la identificación, el lugar y las coordenadas, la elevación, la fecha y la cámara, y las notas de campo, pero nunca quién la envió.",
        },
        onFail: {
          en: "Open decision: coordinates are published to four decimals, including for protected species.",
          es: "Decisión pendiente: las coordenadas se publican con cuatro decimales, incluso para especies protegidas.",
        },
        code: ["app/observations/page.tsx", "app/observations/[id]/page.tsx"],
      },
      {
        id: "publish.proxy",
        icon: "link",
        title: { en: "Image proxy", es: "Proxy de imágenes" },
        meta: {
          en: `${imageProxy.rateLimitMax} / ${proxyWindowSeconds} s per IP`,
          es: `${imageProxy.rateLimitMax} / ${proxyWindowSeconds} s por IP`,
        },
        where: "server",
        what: {
          en: "Photos live in private storage, so the browser gets them through /api/image. The proxy fetches only from this app's private Blob store and passes on only ordinary image formats. Requests are counted per IP address in the same Neon table as the identification limit, with the address stored only as a keyed one-way hash.",
          es: "Las fotos están en almacenamiento privado, así que el navegador las obtiene mediante /api/image. El proxy solo consulta el almacén privado de Blob de esta aplicación y solo deja pasar formatos de imagen comunes. Las solicitudes se cuentan por dirección IP en la misma tabla de Neon que el límite de identificaciones, y la dirección se guarda solo como un hash irreversible con clave.",
        },
        limits: [
          {
            label: {
              en: "Requests per IP address",
              es: "Solicitudes por dirección IP",
            },
            value: {
              en: `${imageProxy.rateLimitMax} every ${proxyWindowSeconds} s`,
              es: `${imageProxy.rateLimitMax} cada ${proxyWindowSeconds} s`,
            },
          },
        ],
        onFail: {
          en: "Any other address or file type gets a 400. Anyone holding a photo's link can view that photo, whatever the observation's status.",
          es: "Cualquier otra dirección o tipo de archivo recibe un 400. Quien tenga el enlace de una foto puede verla, sin importar el estatus de la observación.",
        },
        code: ["app/api/image/route.ts"],
      },
    ],
  },
];

/** Every node, flattened, for lookups by id. */
export const WORKFLOW_NODES: WorkflowNode[] = WORKFLOW.flatMap(
  (stage) => stage.nodes,
);

export const WHERE_LABEL: Record<Where, Text> = {
  browser: { en: "Browser", es: "Navegador" },
  server: { en: "Server", es: "Servidor" },
  external: { en: "External service", es: "Servicio externo" },
  storage: { en: "Storage", es: "Almacenamiento" },
  people: { en: "People", es: "Personas" },
};

export const SERVICE_LABEL: Record<ServiceId, string> = {
  clerk: "Clerk",
  rateLimit: "Neon Postgres (counters)",
  inaturalist: "iNaturalist",
  nominatim: "Nominatim",
  openMeteo: "Open-Meteo",
  openai: "OpenAI",
  gbif: "GBIF",
  enciclovida: "EncicloVida",
  blob: "Vercel Blob",
  neon: "Neon Postgres",
  sentry: "Sentry",
};

// ── Live status (GET /api/admin/status) ───────────────────────────────

export type ProbeState = "ok" | "down" | "unconfigured";

export interface ProbeResult {
  state: ProbeState;
  /** Round-trip time. Absent when nothing was called. */
  ms?: number;
  detail?: Text;
}

export interface StatusResponse {
  checkedAt: string;
  services: Record<ServiceId, ProbeResult>;
}
