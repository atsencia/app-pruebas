package expo.modules.brujulacamara

import android.content.Context
import android.hardware.GeomagneticField
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.SystemClock
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Rumbo hacia donde apunta la CÁMARA TRASERA (no la parte de arriba del
 * celular, que es lo que da expo-location y que con el teléfono vertical
 * apunta al cielo).
 *
 * Con el sensor de rotación se obtiene la matriz R (celular → mundo, con X =
 * este, Y = norte, Z = arriba). La cámara trasera mira hacia el -Z del
 * celular; su dirección en el mundo es la tercera columna de R con el signo
 * cambiado, y el rumbo es el ángulo de esa dirección medido desde el norte.
 * Si la cámara apunta casi recto al piso o al cielo ese ángulo no está
 * definido: ahí se usa hacia dónde apunta la parte de arriba del celular.
 *
 * Con la ubicación (setUbicacion) se corrige la declinación magnética y el
 * rumbo queda referido al norte verdadero (en Bogotá son unos 7° al oeste).
 *
 * El sensor solo corre mientras JS escucha el evento "onRumbo".
 */
class BrujulaCamaraModule : Module() {
  private val sensorManager: SensorManager?
    get() = appContext.reactContext?.getSystemService(Context.SENSOR_SERVICE) as? SensorManager

  private var declinacion: Float? = null
  private var precisionSensor = 0
  // Suavizado: se promedian seno y coseno para no saltar entre 359° y 0°.
  private var sx = 0.0
  private var cx = 0.0
  private var iniciado = false
  private var ultimoEnvio = 0L
  private var ultimoRumbo: Double? = null

  private val rot = FloatArray(9)
  private val orient = FloatArray(3)

  private val listener = object : SensorEventListener {
    override fun onSensorChanged(event: SensorEvent) {
      SensorManager.getRotationMatrixFromVector(rot, event.values)
      val ex = -rot[2].toDouble()
      val ny = -rot[5].toDouble()
      val horizontal = sqrt(ex * ex + ny * ny)
      val radianes = if (horizontal > 0.35) {
        atan2(ex, ny)
      } else {
        SensorManager.getOrientation(rot, orient)
        orient[0].toDouble()
      }
      if (!iniciado) {
        sx = sin(radianes); cx = cos(radianes); iniciado = true
      } else {
        sx = sx * 0.8 + sin(radianes) * 0.2
        cx = cx * 0.8 + cos(radianes) * 0.2
      }
      var grados = Math.toDegrees(atan2(sx, cx))
      val magnetico = (grados + 360.0) % 360.0
      declinacion?.let { grados += it }
      val rumbo = (grados + 360.0) % 360.0
      ultimoRumbo = rumbo

      val ahora = SystemClock.elapsedRealtime()
      if (ahora - ultimoEnvio < 100) return // ~10 por segundo bastan
      ultimoEnvio = ahora
      sendEvent("onRumbo", mapOf(
        "rumbo" to rumbo,
        "magnetico" to magnetico,
        "norteVerdadero" to (declinacion != null),
        "precision" to precisionSensor, // 0 sin confiar … 3 alta
      ))
    }

    override fun onAccuracyChanged(sensor: Sensor, accuracy: Int) {
      precisionSensor = accuracy
    }
  }

  private fun iniciar() {
    val sm = sensorManager ?: return
    val sensor = sm.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR) ?: return
    iniciado = false
    sm.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_GAME)
  }

  private fun detener() {
    sensorManager?.unregisterListener(listener)
  }

  override fun definition() = ModuleDefinition {
    Name("BrujulaCamara")
    Events("onRumbo")

    OnStartObserving { iniciar() }
    OnStopObserving { detener() }
    OnDestroy { detener() }

    // ¿El celular tiene sensor de rotación? (algunos de gama baja no traen magnetómetro)
    Function("disponible") {
      sensorManager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR) != null
    }

    // Último rumbo calculado (null si el sensor no ha corrido).
    Function("rumboActual") { ultimoRumbo }

    Function("setUbicacion") { latitud: Double, longitud: Double, altitud: Double ->
      declinacion = GeomagneticField(
        latitud.toFloat(), longitud.toFloat(), altitud.toFloat(), System.currentTimeMillis()
      ).declination
    }
  }
}
