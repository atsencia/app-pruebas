# Cambios aplicados al backend de Vecindad

Registro de los cambios hechos al backend (`BACKEND-VECINDAD/dockerfile`,
repo `master`) entre el 3 y el 6 de diciembre de 2026, y lo que falta
por hacer. El detalle técnico vive en `docs/SISTEMA.md` del backend.

**Producción:** `https://vecindad.sencia.com.co:9000`
**Servidor:** `/srv/apps/app-vecindad`. El deploy es manual: `git pull`,
correr las migraciones y después `docker compose up -d --build`.

---

## Estado de los commits

| Commit | Fecha | Qué | En prod |
|---|---|---|---|
| `2ca9f46` | 03-12 | Rol **Consulta** en el panel: solo ve actas | Sí |
| `0e6e5a9` | 03-12 | Panel nuevo: menú lateral, iconos y login renovado | Sí |
| `2e09473` | 04-12 | Docs: transcripción pendiente de las actas escaneadas de Movistar | Sí |
| `35390d8` | 04-12 | Login con **correo** y edición de usuarios | Sí |
| `7ebfe2b` | 04-12 | **Superadmin / Coordinador**, edición de actas con bitácora, firmas en físico y colores nuevos | Sí |
| `b13daec` | 04-12 | Acta: videos verticales completos y los `.mov` servidos como `video/mp4` | Sí |
| `4ef7fef` | 04-12 | Bitácora: etiqueta para la conversión de videos | **No** (falta push) |
| `bf47490` | 06-12 | Ojo para ver la contraseña y el Coordinador gestiona usuarios | **No** (falta push) |

---

## 1. Roles

| Rol | Banderas en `usuarios` | Qué puede hacer |
|---|---|---|
| **Superadmin** | `is_admin` + `is_superadmin` | Todo: todos los usuarios, configuración, Excel/webhook, edición de actas, bitácora y firmas en físico |
| **Coordinador** | solo `is_admin` | Flujo de revisión y firmas. **Usuarios Gestor, Interventoría y Consulta**: crearlos, editarlos, cambiarles la clave y eliminarlos |
| **Interventoría** | `is_interventoria` | Panel reducido: Pendientes e Historial; firma |
| **Consulta** | `is_consulta` | Solo ver actas |
| **Gestor** | ninguna | Usa la app móvil; no entra al panel |

- Cuando corrió la migración, todos los que eran admin quedaron como
  **Superadmin**. Los Coordinadores nuevos se crean desde el panel.
- Un Coordinador **no** puede ver los botones de edición ni tocar a un
  Coordinador o Superadmin, ni darle esos roles a nadie: el backend responde 403.
  Sí puede cambiar **su propia** contraseña.
- Nadie puede eliminarse a sí mismo. Un Superadmin no puede quitarse su
  propio rol ni desactivarse.
- En el panel, el texto "Social" pasó a llamarse "Coordinación". En la API,
  el rol `"social"` sigue existiendo como alias de coordinador.

## 2. Login

- El panel entra con **correo o documento**: si lo escrito tiene "@", busca
  por correo; si no, por documento.
- **La app móvil no cambió.** Sigue mandando `{documento, password}`, así
  que los gestores entran igual que siempre. No hace falta un build nuevo.
- El correo es obligatorio para los usuarios del panel (Coordinador,
  Superadmin, Interventoría y Consulta) y opcional para los gestores.
- **Ojo para ver la contraseña** en todos los campos de clave del panel:
  login, nuevo usuario, restablecer contraseña y clave del Excel. Al abrir
  un modal, las claves vuelven a quedar ocultas.

## 3. Edición de actas y bitácora (solo Superadmin)

- Pestaña **Editar actas**: edita los campos del acta. Pide un motivo de al
  menos 10 caracteres y revisa la versión, para que dos personas no se pisen
  los cambios. Escribe en la base, en `datos.json` y, si existe, en el
  `datos.cerrado.json` del acta cerrada. Si algo falla, deshace todo.
- Pestaña **Bitácora**: tabla `auditoria_actas`. Guarda por acta quién hizo
  qué y cuándo, el motivo y el antes y después de cada campo. Se registran:
  ediciones, cambios de estado (`revision:<acción>`), links de firma, firmas,
  re-subidas del gestor, cambios de estado forzados y conversiones de video.
- **Cambio de estado forzado**:
  - Al **cerrar**, congela el `datos.cerrado.json`.
  - Al **reabrir**, restaura `datos.json` desde esa copia congelada.
  - Al devolver al gestor, quita el `.done`.

## 4. Firmas en físico

- Columna `registros.firmas_en_fisico`. Sirve para las actas escaneadas de
  Movistar Arena, que tienen las firmas en papel.
- Con la marca puesta, el acta cuenta como firmada: se puede pedir la firma
  de Interventoría y cerrar sin firma digital. En el panel aparece como un
  chip "Firmas en físico".
- La marca la pone solo un Superadmin, por proyecto, con motivo en la
  bitácora. Aplica únicamente a actas escaneadas.

## 5. Panel: diseño

- Sin degradados. Un solo azul, `#0F2238`, y el acento **verde gramilla**
  `#BFFF72`, con texto e iconos negros encima.
- Menú lateral con iconos y login renovado.

## 6. Videos

- **Acta pública** (`acta.html`): los videos verticales se ven completos
  (`contain`, sobre fondo negro), con `playsinline`. Los `.mov` se sirven
  como `video/mp4`.
- **Conversión de las actas de Movistar Arena:**
  - 218 videos HEVC/`.mov` en 156 actas pasaron a MP4 H.264, de 1080p como
    máximo, con faststart y los HDR del iPhone ajustados a color normal.
    Pesan 15,3 GB en vez de 67,6 GB.
  - Están en `C:\import_vecindad\videos_web\` y **falta subirlos y
    reemplazarlos en el servidor**: `subir.sftp` y después
    `reemplazar_videos.py probar|aplicar|deshacer`.
  - Los originales quedan en `~/respaldos/videos_originales_2026-12-04/`.
  - **La base no cambia:** los nombres de los videos solo están en el
    `datos.json`.
- `video_K17.mp4` (acta ID-302-K17-P3) está dañado desde el origen. Hay
  que recuperarlo de otro respaldo o del celular.

## 7. Migraciones

`scripts/migrate_2026-12-superadmin.sql` se puede correr varias veces sin
problema y está en el loop de `deploy.yml`. Hace tres cosas:

- `usuarios.is_superadmin`. Solo la primera vez sube a Superadmin a los que
  eran admin.
- `registros.firmas_en_fisico`.
- La tabla `auditoria_actas`.

Ya corrió en producción. Los commits `4ef7fef` y `bf47490` **no traen
migraciones**.

### Deploy de lo pendiente

```bash
# local, desde BACKEND-VECINDAD/dockerfile
git push origin master

# servidor
cd /srv/apps/app-vecindad
git pull
docker compose up -d --build api
```

---

## Pendientes

1. **Push y deploy** de `4ef7fef` y `bf47490`.
2. **Subir y reemplazar los 218 videos convertidos** y después revisar en
   un par de actas que se reproducen.
3. **Transcripción** de las actas escaneadas de Movistar Arena, a mano o
   por la noche. Cerrarlas después, usando "Firmas en físico".
4. **Recuperar `video_K17.mp4`.**
5. Opcional: que el processor convierta solo los videos HEVC/`.mov` que
   lleguen nuevos, porque los iPhone van a seguir mandando HEVC.

## Pendiente: refactor del frontend de la app móvil (UX/UI)

La app (`app-pruebas`, Expo / React Native, versión 1.0.4 en producción)
**funciona**, pero necesita un repaso completo de UX/UI. Como referencia
usar **Apple Human Interface Guidelines**, aunque la app es solo para
Android: sirven como criterio de claridad, jerarquía y consistencia,
adaptando a Material lo que sea propio de Android (botón atrás, barra de
navegación, etc.).

Puntos a revisar:

- **Jerarquía y claridad:** una acción principal por pantalla; títulos y
  textos de ayuda cortos; menos texto en los formularios largos del acta.
- **Navegación:** que el flujo lote → acta madre → zonas → fotos, videos y
  firmas sea predecible, con atrás y cancelar consistentes y el progreso
  del acta siempre visible.
- **Formularios:** agrupar los campos por secciones colapsables, usar el
  teclado correcto para cada campo (numérico, correo), validar mientras se
  escribe y mostrar los errores junto al campo.
- **Estados:** carga, vacío, error y sin conexión en cada pantalla. Que la
  subida en segundo plano muestre bien el avance y los reintentos.
- **Toques y accesibilidad:** áreas táctiles de 44 pt o 48 dp como mínimo,
  contraste AA, tamaños de letra dinámicos y etiquetas para lectores de
  pantalla.
- **Consistencia visual:** alinear con el panel (azul `#0F2238` y verde
  gramilla `#BFFF72`), con una escala de espacios y tipografía y los mismos
  componentes para botones, tarjetas y chips.
- **Feedback:** confirmación clara al subir, firmar o guardar; háptica
  ligera en las acciones importantes; mensajes que digan qué hacer, no solo
  qué falló.
- **Cámara y multimedia:** una vista previa con orden y descripción de las
  fotos más cómoda; avisar del peso del video antes de subirlo, o
  comprimirlo en el teléfono.
- **Login:** ya tiene el ojo para ver la contraseña y muestra los errores
  reales del backend. Falta revisar el tono de los mensajes y la
  recuperación de la clave (hoy solo la cambia un Coordinador o Superadmin
  desde el panel).

Hacer el refactor en una rama aparte, por pantallas, con pruebas en
dispositivos Android de gama media.
