package expo.modules.marcavideo

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaMetadataRetriever
import android.net.Uri
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.common.Effect
import androidx.media3.effect.BitmapOverlay
import androidx.media3.effect.TextureOverlay
import androidx.media3.effect.OverlayEffect
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import com.google.common.collect.ImmutableList
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/**
 * Marca de agua en videos: quema un PNG transparente (la misma marca que las
 * fotos, renderizada en JS al tamaño del video) sobre todos los cuadros, con
 * media3 Transformer. El audio se copia tal cual.
 */
@UnstableApi
class MarcaVideoModule : Module() {
  private val contexto get() = appContext.reactContext ?: throw CodedException("Sin contexto")

  private fun aUri(ruta: String): Uri =
    if (ruta.startsWith("file://") || ruta.startsWith("content://")) Uri.parse(ruta) else Uri.fromFile(File(ruta))

  private fun aRuta(ruta: String): String = ruta.removePrefix("file://")

  override fun definition() = ModuleDefinition {
    Name("MarcaVideo")

    /** Tamaño con que se VE el video (ya aplicada la rotación) y su duración en ms. */
    AsyncFunction("dimensiones") { video: String ->
      val r = MediaMetadataRetriever()
      try {
        r.setDataSource(contexto, aUri(video))
        val w = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: 0
        val h = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull() ?: 0
        val rot = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
        val ms = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
        val girado = rot % 180 != 0
        mapOf("ancho" to if (girado) h else w, "alto" to if (girado) w else h, "rotacion" to rot, "duracionMs" to ms)
      } finally {
        r.release()
      }
    }

    /** Quema `marca` (PNG del mismo tamaño que el video) en `video` y guarda en `salida`. */
    // Primer cuadro (ya rotado) como JPEG chico para la tarjeta del video.
    AsyncFunction("miniatura") { video: String, salida: String ->
      val r = MediaMetadataRetriever()
      try {
        r.setDataSource(contexto, aUri(video))
        val cuadro = r.getFrameAtTime(500_000L, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
          ?: r.frameAtTime
          ?: throw CodedException("ERR_MINIATURA", "El video no tiene cuadros legibles", null)
        val escala = 360f / maxOf(cuadro.width, cuadro.height)
        val chico = if (escala < 1f)
          Bitmap.createScaledBitmap(cuadro, (cuadro.width * escala).toInt(), (cuadro.height * escala).toInt(), true)
        else cuadro
        val destino = File(Uri.parse(salida).path ?: salida)
        destino.parentFile?.mkdirs()
        destino.outputStream().use { chico.compress(Bitmap.CompressFormat.JPEG, 80, it) }
        "file://" + destino.absolutePath
      } finally {
        r.release()
      }
    }

    AsyncFunction("quemar") { video: String, marca: String, salida: String, promise: Promise ->
      try {
        val bitmap = BitmapFactory.decodeFile(aRuta(marca))
          ?: throw CodedException("No se pudo leer la marca")
        val efecto = OverlayEffect(ImmutableList.of<TextureOverlay>(BitmapOverlay.createStaticBitmapOverlay(bitmap)))
        val editado = EditedMediaItem.Builder(MediaItem.fromUri(aUri(video)))
          .setEffects(Effects(ImmutableList.of(), ImmutableList.of<Effect>(efecto)))
          .build()
        val destino = aRuta(salida)
        File(destino).parentFile?.mkdirs()
        File(destino).delete()
        val transformer = Transformer.Builder(contexto)
          .addListener(object : Transformer.Listener {
            override fun onCompleted(composition: Composition, result: ExportResult) {
              bitmap.recycle()
              promise.resolve("file://$destino")
            }

            override fun onError(composition: Composition, result: ExportResult, exception: ExportException) {
              bitmap.recycle()
              File(destino).delete()
              promise.reject("ERR_MARCA_VIDEO", exception.message ?: "Falló el video", exception)
            }
          })
          .build()
        transformer.start(editado, destino)
      } catch (e: Exception) {
        promise.reject("ERR_MARCA_VIDEO", e.message ?: "Falló el video", e)
      }
    }.runOnQueue(Queues.MAIN)
  }
}
