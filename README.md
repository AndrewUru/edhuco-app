# EDHUCO · App inmersiva

Un viaje sonoro e inmersivo por el bosque de EDHUCO. Hecho con **Astro 5** y **Three.js**, el sitio es estático y está listo para **Vercel**.

| Ruta | Experiencia |
| --- | --- |
| `/` | **Viaje por scroll en 3D**: la cámara recorre un sendero (el bosque, el jaguar, el vuelo del cóndor, la serpiente a ras de suelo, el pulso y el claro). Incluye las capas de sonido: tambor, flauta y cuenco. |
| `/ritual/` | **Ritual sonoro guiado** de unos 8 minutos en 6 fases. El círculo respira contigo y late con el sonido. Mantiene la pantalla encendida y permite guardar, recuperar o borrar una nota en el navegador. |
| `/oraculo/` | Baraja tridimensional con 53 cartas, práctica de respiración, colección y mensajes descargables. |
| `/animal/` | **Elige tu animal**: un test de 5 preguntas que te da tu animal, una pregunta para el diario y una práctica de un minuto. |
| `/aviso-legal/`, `/privacidad/`, `/cookies/` | Información legal, tratamiento de datos y borrado del diario local. |

La escena 3D y el sonido siguen activos al cambiar de página (View Transitions).

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # genera dist/
```

Para probar el ritual en modo rápido, abre `/ritual/?escala=0.1` (dura un 10 %).

## Qué editar

- `src/data/animals.ts`: textos de los animales, colores, rutas de las fotografías WebP en `public/animales/` y las preguntas del test
- `src/data/ritual.ts`: fases del ritual, duraciones, capas de sonido y frases guía
- `src/data/site.ts`: enlace a la web principal (`mainSiteUrl`), que muestra el botón de talleres al final del viaje
- `src/lib/audio.ts`: síntesis del sonido (bordón, tambor, flauta, cuenco)
- `src/lib/forest.ts`: escena 3D (sendero de la cámara, árboles, luciérnagas, círculo)

## Publicar en `app.tu-dominio` con Vercel

1. Sube el proyecto a GitHub (por ejemplo `AndrewUru/edhuco-app`).
2. En Vercel, ve a **Add New → Project** e importa el repositorio. El framework *Astro* se detecta solo y no hay que tocar nada.
3. En el proyecto, ve a **Settings → Domains** y añade `app.tu-dominio` (por ejemplo `app.edhuco.es`).
4. Vercel te indicará un registro DNS. En el panel de tu proveedor de dominio crea:
   - **Tipo:** `CNAME`
   - **Nombre/Host:** `app`
   - **Valor:** el que muestre Vercel (normalmente `cname.vercel-dns.com` o uno específico del proyecto)
5. Espera a que se propague, de minutos a unas horas. Vercel emite el certificado HTTPS automáticamente.
6. Opcional: pon la URL final en `site` dentro de `astro.config.mjs`.

El dominio principal no se toca: solo se añade el registro `app`.

## Notas

- El sonido se sintetiza en el navegador, sin archivos. En iPhone, si el interruptor de silencio está activado, puede no oírse.
- Respeta `prefers-reduced-motion` y, si el dispositivo no tiene WebGL, muestra un fondo degradado en lugar de la escena 3D.
- Para usar grabaciones reales de Kiron (voz, tambor), basta con añadir archivos a `public/audio/` y reproducirlos desde `audio.ts`.

## Oráculo

Las 53 fichas se editan en `src/data/cards.json`. Mantén los identificadores estables para conservar los enlaces `/oraculo/#carta-27`. Las cualidades laterales se interpretaron a partir de una foto con texto pequeño y están pendientes de cotejo. Los textos son originales. Cada ficha incluye la fuente de Wikimedia Commons, el autor y la licencia de su fotografía, convertida a WebP. Los motivos de `src/lib/habitat.ts` son composiciones sintéticas con Web Audio.

Ejecuta `node --test tests/oracle.test.mjs` y `npm run build` para comprobar los datos y el sitio.
