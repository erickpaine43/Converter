import { lazy, Suspense, type ComponentType } from 'react';
import { Link } from 'react-router-dom';
import Faq from '../components/Faq';
import SeoHead from '../components/SeoHead';
import OtherTools from '../components/OtherTools';
import ContentSections from '../components/ContentSections';
import RelatedGuides from '../components/RelatedGuides';
import type { ContentSection } from '../content/types';
import JsonLd from '../components/JsonLd';
import { MAX_FILE_SIZE_MB, MAX_FILES_IMAGES, MAX_FILES_MERGE } from '../lib/fileLimits';
import { TOOL_LABELS, toolOgImage, toolPath, type ToolId } from '../lib/tools';
import { BASE_URL, SITE_NAME, canonicalUrl } from '../lib/site';
import { useHydrated } from '../lib/useHydrated';

// Lazy: these libraries (pdfjs-dist, html2canvas, jspdf, pdf-lib) are heavy and
// only needed once the user interacts with the tool, not on initial load.
const converterMap: Record<ToolId, ComponentType> = {
  'images-to-pdf': lazy(() => import('../components/converters/imagesToPdf')),
  'html-to-pdf':   lazy(() => import('../components/converters/HtmlToPdf')),
  'pdf-to-images': lazy(() => import('../components/converters/PdfToImages')),
  'merge-pdfs':    lazy(() => import('../components/converters/MergePdfs')),
  'pdf-to-text':   lazy(() => import('../components/converters/PdfToText')),
};

// Visible text above the converter. The <meta description> is separate (metaDescriptions).
const descriptions: Record<string, string> = {
  'images-to-pdf': 'Convierte tus imágenes JPG o PNG en un documento PDF. Puedes subir varias imágenes, reordenarlas y elegir el tamaño de página antes de convertir.',
  'html-to-pdf':   'Sube un archivo .html o pega tu código y genera un PDF completo, con paginación real y sin perder contenido. Sirve para los documentos que llegan "en formato HTML" (guardados desde un navegador) y no se abren en lectores de PDF, y para facturas o reportes que un sistema genera en HTML.',
  'pdf-to-images': 'Extrae cada página de tu PDF como imagen independiente en formato PNG o JPEG. Elige la calidad según tus necesidades.',
  'merge-pdfs':    'Combina varios archivos PDF en un único documento. Sube los archivos, ordénalos como quieras y descarga el PDF unificado.',
  'pdf-to-text':   'Extrae el contenido de texto de cualquier PDF. Puedes seleccionar un rango de páginas y descargar el texto resultante como archivo .txt.',
};

const faqs: Record<ToolId, { q: string; a: string }[]> = {
  'images-to-pdf': [
    { q: '¿Qué formatos de imagen puedo convertir?', a: 'Actualmente soportamos JPG/JPEG y PNG. Otros formatos como WEBP o GIF no están soportados por las limitaciones de la librería de procesamiento.' },
    { q: '¿Hay límite de imágenes que puedo subir?', a: `Puedes subir hasta ${MAX_FILES_IMAGES} imágenes por conversión, de hasta ${MAX_FILE_SIZE_MB} MB cada una. Ten en cuenta que imágenes muy grandes pueden ralentizar el proceso ya que todo se ejecuta en tu navegador.` },
    { q: '¿Mis imágenes se suben a algún servidor?', a: 'No. Todo el procesamiento ocurre localmente en tu dispositivo. Tus imágenes nunca abandonan tu navegador.' },
    { q: '¿Puedo cambiar el orden de las imágenes?', a: 'Sí, una vez que subes las imágenes aparecen miniaturas con botones para reordenarlas antes de convertir.' },
    { q: '¿Qué tamaño de página me conviene elegir?', a: 'Para documentos que se van a imprimir, elige A4 o Carta según el papel que uses en tu país. Para capturas de pantalla o fotos que solo se van a ver en pantalla, «Original» evita los márgenes blancos, porque cada página toma el tamaño de su imagen.' },
    { q: '¿Por qué el PDF pesa tanto como mis fotos?', a: 'Porque las imágenes se insertan sin reducir su resolución. Si necesitas un PDF más liviano, reduce el tamaño de las fotos antes de convertirlas.' },
  ],
  'html-to-pdf': [
    { q: '¿Puedo subir un archivo en vez de pegar el código?', a: 'Sí. Puedes subir directamente un archivo .html o .htm desde tu dispositivo, o pegar el código a mano — las dos opciones usan el mismo proceso de conversión y la misma vista previa.' },
    { q: '¿Qué pasa si el HTML tiene imágenes que no cargan?', a: 'El PDF se genera igual, completo en texto. Donde iba una imagen que no se pudo recuperar, vas a ver un aviso "[Imagen no disponible]" — y si la imagen tenía un link a una fuente externa, ese link queda visible como texto para que puedas buscarlo después si tienes conexión.' },
    { q: '¿Funciona con documentos largos (muchas páginas)?', a: 'Sí. El PDF se pagina automáticamente según el contenido, así que documentos largos (varios capítulos, reportes extensos) se convierten en múltiples páginas, no en una sola imagen cortada.' },
    { q: '¿Necesito internet después de descargar el PDF?', a: 'No. Una vez generado y descargado, el PDF es un archivo normal que puedes abrir sin conexión, en cualquier lector o app de documentos.' },
    { q: '¿Cómo subo las imágenes junto con el HTML?', a: 'Selecciona el archivo .html y sus imágenes juntos (puedes usar Ctrl+clic para elegir varios). La herramienta identifica el archivo HTML principal y conecta automáticamente cada imagen con la que corresponde en el documento, sin que tengas que hacer nada más.' },
    { q: '¿Y si el HTML ya tiene las imágenes incluidas en el propio archivo?', a: 'No hace falta nada extra: si las imágenes están incrustadas dentro del propio HTML (codificadas en base64, como hacen algunas extensiones que guardan la página en un único .html), la herramienta las usa directamente. Los archivos .mhtml («Página web, un solo archivo» de Chrome y Edge) no son HTML y no se pueden subir.' },
    { q: '¿Hay un límite de tamaño para documentos muy largos?', a: 'Con tamaño de página A4 o Carta, el PDF se pagina automáticamente en tantas páginas como haga falta, así que los documentos largos se convierten completos y legibles. Documentos extremadamente largos podrían toparse con los límites de memoria del navegador al generar la vista previa, aunque es poco común con documentos de uso normal. Con el tamaño «Automático» toda la página se ajusta al contenido, y ahí sí es más probable encontrar ese límite: para documentos largos, elige A4 o Carta.' },
    { q: '¿Qué tan complejo puede ser el HTML?', a: 'Funciona bien con HTML estático y estilos CSS en línea. Hojas de estilo externas o JavaScript dentro del HTML no se procesarán correctamente.' },
    { q: '¿El PDF resultante tendrá el mismo aspecto que la vista previa?', a: 'En la mayoría de los casos sí. La conversión captura visualmente el contenido como lo renderiza el navegador.' },
    { q: '¿Mis archivos se envían a un servidor?', a: 'No. Todo se procesa en tu navegador, sin enviar ningún dato al servidor.' },
    { q: '¿Qué tamaños de página están disponibles?', a: 'Puedes elegir entre A4, Carta o Automático (ajusta la página al tamaño del contenido).' },
  ],
  'pdf-to-images': [
    { q: '¿En qué formatos puedo exportar las imágenes?', a: 'Puedes elegir entre PNG (sin pérdida de calidad) y JPEG (menor tamaño de archivo).' },
    { q: '¿Qué significa la opción de calidad?', a: 'Controla la escala de renderizado: Baja (1x), Media (2x) y Alta (3x). Mayor calidad genera imágenes más grandes y nítidas.' },
    { q: '¿Puedo descargar todas las páginas a la vez?', a: 'Sí, hay un botón "Descargar todas" que descarga todas las páginas en secuencia.' },
    { q: '¿Funciona con PDFs protegidos con contraseña?', a: 'No, actualmente solo se pueden procesar PDFs sin contraseña.' },
  ],
  'merge-pdfs': [
    { q: '¿Cuántos PDFs puedo unir?', a: `Hasta ${MAX_FILES_MERGE} PDFs por vez, de hasta ${MAX_FILE_SIZE_MB} MB cada uno. Archivos muy pesados pueden consumir bastante memoria del navegador.` },
    { q: '¿Puedo cambiar el orden de los PDFs antes de unirlos?', a: 'Sí, puedes reordenarlos con los botones de subir y bajar antes de hacer clic en Unir.' },
    { q: '¿Se conservan las páginas originales de cada PDF?', a: 'Sí, todas las páginas de todos los PDFs se incluyen en el documento final en el orden que hayas definido.' },
    { q: '¿Mis PDFs se suben a algún servidor?', a: 'No. Todo el proceso ocurre en tu dispositivo. Nadie más tiene acceso a tus archivos.' },
    { q: '¿Se conservan los enlaces, los marcadores y los formularios?', a: 'Los enlaces a páginas web se conservan. Los marcadores (el índice lateral del lector) no pasan al documento unido, y los campos de formulario pueden dejar de ser editables. Si un PDF tiene un formulario, complétalo y guárdalo con «Imprimir» → «Guardar como PDF» antes de unirlo.' },
    { q: '¿Puedo unir PDFs con páginas de distinto tamaño u orientación?', a: 'Sí. Cada página mantiene su tamaño y su orientación originales, así que puedes mezclar hojas A4, Carta y páginas horizontales en el mismo archivo.' },
    { q: '¿Puedo unir PDFs desde el celular?', a: 'Sí, funciona en el navegador del celular sin instalar nada: toca la zona de carga y elige los archivos. Si son muchos o muy pesados, conviene hacerlo en una computadora, porque el proceso usa la memoria del dispositivo.' },
  ],
  'pdf-to-text': [
    { q: '¿Funciona con PDFs escaneados?', a: 'No. Esta herramienta extrae texto digital. Los PDFs generados a partir de imágenes escaneadas no contienen texto seleccionable, por lo que el resultado estará vacío.' },
    { q: '¿Puedo extraer solo algunas páginas?', a: 'Sí, puedes indicar desde qué página hasta qué página quieres extraer el texto.' },
    { q: '¿En qué formato se descarga el texto?', a: 'El texto se descarga como un archivo .txt con marcadores de página.' },
    { q: '¿Se conserva el formato del texto (tablas, columnas)?', a: 'El texto se extrae de forma lineal. Tablas y columnas pueden no conservar su estructura visual original.' },
    { q: '¿Qué tamaño máximo puede tener el PDF?', a: `Hasta ${MAX_FILE_SIZE_MB} MB, y se procesa un PDF por vez. No hay un límite fijo de páginas.` },
    { q: '¿Funciona con PDFs protegidos con contraseña?', a: 'No. Si el PDF pide una contraseña para abrirse, primero tienes que guardar una copia sin protección.' },
  ],
};

// <title> (without the " | PDF Converter" suffix added by SeoHead): 50-60
// characters in total, enforced by seo.test.tsx.
const titles: Record<ToolId, string> = {
  'images-to-pdf': 'Convertir Imágenes a PDF Gratis Online',
  'html-to-pdf':   'Convertir HTML a PDF Gratis Online',
  'pdf-to-images': 'Convertir PDF a Imágenes Gratis Online',
  'merge-pdfs':    'Unir PDFs Gratis Online en un Solo Archivo',
  'pdf-to-text':   'Extraer Texto de PDF Gratis Online',
};

// <meta description> (and og/twitter:description), 150-160 characters,
// enforced by seo.test.tsx. Separate from the visible `descriptions` text.
const metaDescriptions: Record<ToolId, string> = {
  'merge-pdfs':    'Une varios PDFs en un solo archivo, gratis y online. Ordénalos antes de combinarlos, sin registro y sin subir nada: todo se procesa en tu propio navegador.',
  'images-to-pdf': 'Convierte imágenes JPG y PNG a PDF gratis. Ordena tus fotos, elige A4, Carta o el tamaño original y descarga el PDF. Sin registro y sin subir tus archivos.',
  'pdf-to-images': 'Convierte cada página de un PDF en una imagen PNG o JPG, gratis y online. Elige la calidad y descarga las páginas. Sin registro y sin subir tus archivos.',
  'pdf-to-text':   'Extrae el texto de un PDF digital gratis y online: elige el rango de páginas, cópialo o descárgalo como archivo .txt. Sin registro y sin subir tus archivos.',
  'html-to-pdf':   'Convierte un archivo o código HTML a PDF gratis, con paginación real e imágenes incluidas. Sin registro y sin subir nada: todo ocurre en tu navegador.',
};

// Explanatory content below the converter and above the FAQ: how to use it,
// what it's for and how it works/its limits. Rendered outside the widget's
// Suspense, so it's in the pre-rendered HTML (visible without JS and to Google).
// The specifics (formats, limits, scales) mirror what each converter's code
// does: keep this text, and the guides in src/content/guides/ that mention it,
// in sync with any behavior change.
const extraContent: Record<ToolId, ContentSection[]> = {
  'merge-pdfs': [
    {
      title: 'Cómo unir PDFs paso a paso',
      steps: [
        'Selecciona los PDFs que quieres combinar o arrástralos a la zona de carga. Puedes agregar más archivos después, en varias tandas.',
        'Ordénalos con las flechas ↑ y ↓: el orden de la lista es el orden en que aparecerán en el documento final. Si agregaste un archivo por error, quítalo con ✕.',
        'Haz clic en «Unir PDFs». Una barra de progreso te muestra cuántos archivos van procesados.',
        'Descarga el resultado con «Descargar PDF unido».',
      ],
    },
    {
      title: '¿Para qué sirve unir PDFs?',
      paragraphs: ['Es la forma más simple de entregar un solo archivo en lugar de muchos sueltos. Algunos usos típicos:'],
      items: [
        'Armar un expediente o legajo a partir de varios PDFs sueltos: documento de identidad, constancias, certificados y formularios en un único archivo para presentar en un trámite.',
        'Juntar las facturas o comprobantes del mes en un solo adjunto para enviárselos a tu contador.',
        'Unir los capítulos o anexos de un informe que se exportaron por separado.',
        'Combinar páginas que escaneaste en distintos momentos en un único documento ordenado.',
      ],
    },
    {
      title: 'Cómo funciona y qué límites tiene',
      paragraphs: [
        'La unión se hace completamente en tu navegador con pdf-lib, una librería de código abierto: tus archivos no se suben a ningún servidor y nadie más puede verlos, así que puedes usarla también con documentos confidenciales.',
        'Las páginas se copian tal cual, sin convertirlas en imágenes: el texto sigue siendo seleccionable y la calidad es la misma que en los PDFs originales.',
        `Puedes unir hasta ${MAX_FILES_MERGE} PDFs de hasta ${MAX_FILE_SIZE_MB} MB cada uno. Como todo ocurre en tu dispositivo, con archivos muy pesados la velocidad depende de la memoria de tu computadora o teléfono. Los PDFs protegidos con contraseña no se pueden unir: quita la protección antes de subirlos.`,
      ],
    },
    {
      title: 'Qué hacer si un PDF no se deja unir',
      items: [
        'Tiene contraseña: si la conoces, abre el PDF en Chrome o Edge, escríbela, pulsa Ctrl+P (Cmd+P en Mac) y elige «Guardar como PDF». La copia queda sin contraseña y ya se puede unir, siempre que el documento permita imprimirse.',
        `Pesa más de ${MAX_FILE_SIZE_MB} MB: divídelo con ese mismo menú de impresión, indicando un rango de páginas (por ejemplo, 1-50 y después 51-100), y une las partes en orden. También puedes reducir su peso antes.`,
        'Aparece como dañado: ábrelo en el navegador y guárdalo de nuevo como PDF. Si tampoco abre ahí, pide que te lo envíen otra vez, porque la descarga pudo quedar incompleta.',
      ],
      guide: { slug: 'como-reducir-el-peso-de-un-pdf', label: 'Guía: cómo reducir el peso de un PDF' },
    },
  ],
  'images-to-pdf': [
    {
      title: 'Cómo convertir imágenes a PDF paso a paso',
      steps: [
        'Selecciona tus fotos o imágenes JPG o PNG, o arrástralas a la zona de carga.',
        'Revisa el orden en las miniaturas y ajústalo con las flechas: cada imagen será una página del PDF, en ese mismo orden.',
        'Elige el tamaño de página («Original», A4 o Carta) y la orientación, vertical u horizontal. Con «Original», cada página toma el tamaño de su imagen.',
        'Haz clic en «Convertir a PDF» y descarga el documento.',
      ],
    },
    {
      title: '¿Para qué sirve?',
      items: [
        'Convertir fotos de documentos sacadas con el celular (un contrato, un recibo, apuntes de clase) en un PDF para enviar por correo o subir a un trámite que solo acepta PDF.',
        'Juntar varias capturas de pantalla, por ejemplo de un comprobante de pago o una conversación, en un único archivo.',
        'Armar un portafolio o catálogo sencillo a partir de imágenes de tus trabajos o productos.',
      ],
    },
    {
      title: 'Cómo funciona y qué límites tiene',
      paragraphs: [
        'La conversión ocurre en tu navegador: las imágenes no se suben a ningún servidor.',
        'Cada imagen se escala para entrar completa en la página, centrada, sin deformarse ni recortarse. Las fotos se insertan sin pérdida de calidad, sin volver a comprimirlas con pérdida.',
        `Solo se admiten JPG y PNG. Otros formatos, como WEBP, GIF o las fotos HEIC del iPhone, hay que convertirlos antes a JPG. Puedes subir hasta ${MAX_FILES_IMAGES} imágenes de hasta ${MAX_FILE_SIZE_MB} MB cada una.`,
      ],
    },
    {
      title: 'Cómo pasar fotos HEIC del iPhone a JPG',
      paragraphs: ['El iPhone guarda las fotos en HEIC para ahorrar espacio. Si la herramienta no acepta las tuyas, conviértelas primero:'],
      items: [
        'En el iPhone, con fotos que ya tienes: guárdalas en la app Archivos, mantén el dedo sobre una, toca «Acciones rápidas» → «Convertir imagen» y elige JPEG.',
        'En una Mac: abre la foto con Vista Previa, ve a «Archivo» → «Exportar» y elige JPEG.',
        'Para las próximas fotos: en los ajustes de la cámara del iPhone, entra en «Formatos» y elige «Más compatible». Desde ese momento se guardan en JPG.',
      ],
      guide: { slug: 'como-pasar-fotos-del-celular-a-pdf', label: 'Guía: cómo pasar fotos del celular a un PDF' },
    },
  ],
  'pdf-to-images': [
    {
      title: 'Cómo convertir un PDF a imágenes paso a paso',
      steps: [
        'Selecciona el PDF o arrástralo a la zona de carga.',
        'Elige el formato: PNG (sin pérdida, ideal para texto y gráficos) o JPEG (archivos más livianos, ideal para fotos).',
        'Elige la calidad: Baja, Media o Alta. Cuanto más alta, más nítida y más pesada es cada imagen.',
        'Haz clic en «Convertir»: vas a ver una vista previa de cada página.',
        'Descarga solo las páginas que necesites, o todas con «Descargar todas».',
      ],
    },
    {
      title: '¿Para qué sirve?',
      items: [
        'Publicar una página de un PDF en redes sociales, en una presentación o en un sitio web, donde no se puede insertar un PDF directamente.',
        'Enviar una página puntual por WhatsApp u otro chat como imagen, que se ve sin tener que abrir otro programa.',
        'Sacar la portada de un informe o de un libro para usarla como miniatura.',
        'Pegar una página de un PDF dentro de un documento de Word o de Google Docs.',
      ],
    },
    {
      title: 'Cómo funciona y qué límites tiene',
      paragraphs: [
        'Cada página se dibuja en tu navegador con PDF.js, el mismo motor que usa Firefox para mostrar PDFs, y se exporta como imagen. El archivo no sale de tu dispositivo.',
        'Como referencia, una página A4 sale de unos 595 × 842 píxeles en calidad Baja, 1190 × 1684 en Media y 1786 × 2526 en Alta.',
        'Todas las páginas se convierten de una vez y quedan en memoria: con PDFs de muchas páginas en calidad Alta el proceso puede tardar y consumir bastante memoria, sobre todo en el celular. Al usar «Descargar todas», algunos navegadores piden permiso para descargar varios archivos a la vez. Los PDFs protegidos con contraseña no se pueden convertir.',
      ],
    },
  ],
  'pdf-to-text': [
    {
      title: 'Cómo extraer el texto de un PDF paso a paso',
      steps: [
        'Selecciona el PDF o arrástralo a la zona de carga. La herramienta te muestra cuántas páginas tiene.',
        'Si solo necesitas una parte, indica el rango de páginas (desde y hasta).',
        'Haz clic en «Extraer Texto»: el texto aparece debajo, listo para copiar.',
        'Si quieres guardarlo, descárgalo como archivo .txt con «Descargar .txt».',
      ],
    },
    {
      title: '¿Para qué sirve?',
      items: [
        'Copiar el contenido de un PDF para editarlo en un procesador de texto, sin tener que seleccionarlo página por página.',
        'Buscar, citar o resumir fragmentos de un informe, un contrato o un trabajo académico largo.',
        'Pasar el texto a un traductor, a un lector de pantalla o a cualquier herramienta que solo acepte texto plano.',
      ],
    },
    {
      title: 'Cómo funciona y qué límites tiene',
      paragraphs: [
        'El texto se lee directamente de la capa digital del PDF con PDF.js, en tu navegador: el archivo no se sube a ningún servidor.',
        'El resultado es texto plano, con un separador «--- Página N ---» al comienzo de cada página. El formato se pierde: negritas, tablas y columnas se convierten en texto corrido.',
        'No incluye reconocimiento óptico de caracteres (OCR): si el PDF es un escaneo o una foto, no tiene texto digital y el resultado va a salir vacío. Una forma rápida de saberlo: si en tu lector de PDF no puedes seleccionar el texto con el mouse, esta herramienta tampoco va a poder extraerlo.',
      ],
    },
    {
      title: 'Ejemplo: cómo queda el texto de una factura',
      paragraphs: [
        'Imagina una factura con un encabezado y una tabla de dos columnas, «Concepto» e «Importe». En el PDF ves la tabla ordenada; en el .txt, el mismo contenido queda en una sola línea:',
        '«Factura 0042 Fecha: 3 de marzo Concepto Importe Diseño web 300 Dominio 15 Total 315»',
        'Están todas las palabras y cifras, pero no las columnas. Para citar, buscar o traducir es suficiente. Si necesitas la tabla en una hoja de cálculo, vas a tener que volver a separar los datos a mano.',
      ],
    },
  ],
  'html-to-pdf': [
    {
      title: '¿Por qué tengo un HTML en vez de un PDF?',
      paragraphs: [
        'Es más común de lo que parece: alguien guarda una página o un documento desde el navegador con "Guardar como página web", y el resultado es un archivo .html que dice ser un PDF pero no se comporta como uno — no se abre en lectores de PDF, y muchas apps de documentos ni siquiera lo reconocen.',
        'Esta herramienta convierte ese archivo a un PDF real, respetando el texto completo del documento. Si el HTML es largo, el PDF se pagina correctamente en vez de generar una sola imagen gigante. Y si alguna imagen del documento no se puede recuperar, el PDF lo indica claramente en el lugar donde iba la imagen.',
        'Si tienes las imágenes del documento por separado, puedes subirlas junto con el archivo .html: la herramienta las reconoce automáticamente por su nombre y las incluye en el PDF. Si no las tienes, o si la imagen no se puede recuperar, verás un aviso en su lugar, nunca un ícono roto sin explicación.',
      ],
    },
  ],
};

// H1 text, distinct from the <title> and from each tool's inner H2.
const h1Titles: Record<string, string> = {
  'images-to-pdf': 'Convertir Imágenes a PDF Gratis Online',
  'html-to-pdf':   'Convertir HTML a PDF Gratis Online',
  'pdf-to-images': 'Convertir PDF a Imágenes Gratis Online',
  'merge-pdfs':    'Unir PDFs Gratis Online',
  'pdf-to-text':   'Extraer Texto de PDF Gratis Online',
};

// Each tool has its own explicit route in AppRoutes (Spanish slug, see
// lib/tools.ts); any other URL falls through to the <NotFound /> catch-all.
// Schema.org per tool: the (free) app, the visible FAQ (same data as <Faq>,
// not a copy) and the Home > Tool breadcrumb.
function toolStructuredData(type: ToolId): Record<string, unknown> {
  const url = canonicalUrl(toolPath(type));
  return {
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${url}#app`,
        name: TOOL_LABELS[type],
        description: metaDescriptions[type],
        url,
        image: `${BASE_URL}${toolOgImage(type)}`,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Cualquiera (navegador web)',
        browserRequirements: 'Requiere JavaScript y un navegador actualizado',
        inLanguage: 'es',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        publisher: { '@type': 'Organization', name: SITE_NAME, url: canonicalUrl('/') },
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        mainEntity: faqs[type].map(item => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Inicio', item: canonicalUrl('/') },
          { '@type': 'ListItem', position: 2, name: TOOL_LABELS[type], item: url },
        ],
      },
    ],
  };
}

export default function ConverterPage({ tool: type }: { tool: ToolId }) {
  const Component = converterMap[type];
  const hydrated = useHydrated();
  const loading = <div className="converter-loading">Cargando herramienta…</div>;

  return (
    <main className="converter-page">
      <SeoHead
        title={titles[type]}
        description={metaDescriptions[type]}
        path={toolPath(type)}
        image={toolOgImage(type)}
      />
      <JsonLd data={toolStructuredData(type)} />
      <Link to="/" className="back-btn">← Volver</Link>
      <h1 className="page-title">{(type && h1Titles[type]) ?? 'Convertidor PDF'}</h1>
      <div className="converter-card">
        {type && descriptions[type] && (
          <p className="converter-desc">{descriptions[type]}</p>
        )}
        {/* Reserves the widget's initial height (index.css) from the
            pre-rendered HTML, so replacing the placeholder doesn't push the
            content below (CLS). */}
        <div className={`converter-widget converter-widget--${type}`}>
          {hydrated ? (
            <Suspense fallback={loading}>
              <Component />
            </Suspense>
          ) : (
            // Server render and the client's first render (hydration): only the
            // placeholder, no Suspense or lazy(). That way the pre-rendered HTML
            // matches exactly, and the widget's import() (pdfjs-dist, html2canvas,
            // jspdf: browser-only libraries that must not be evaluated in Node)
            // only starts after hydration.
            loading
          )}
        </div>
      </div>
      <div className="info-section converter-extra-content">
        <ContentSections sections={extraContent[type]} />
      </div>
      {faqs[type] && <Faq items={faqs[type]} />}
      <RelatedGuides tool={type} />
      <OtherTools current={type} />
    </main>
  );
}
