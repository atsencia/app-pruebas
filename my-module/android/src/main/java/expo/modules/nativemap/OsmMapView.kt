package expo.modules.nativemap
import android.util.Log
import android.content.Context
import android.graphics.drawable.Drawable
import org.osmdroid.config.Configuration
import org.osmdroid.tileprovider.tilesource.TileSourceFactory
import org.osmdroid.util.GeoPoint
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker
import org.osmdroid.views.overlay.Polygon
import org.osmdroid.views.overlay.CopyrightOverlay
import android.graphics.Color
import android.view.MotionEvent
import org.json.JSONArray

class OsmMapView(context: Context) : MapView(context) {
    var onLocationSelected: ((Double, Double) -> Unit)? = null
    private var lastTouchX = 0f
    private var lastTouchY = 0f
    private var marker: Marker? = null
    // Punto con el que se abre el mapa (el guardado o el GPS). Si llega antes de
    // que la vista esté en pantalla, se aplica en onAttachedToWindow: antes el
    // centro fijo de El Campín lo pisaba y el mapa abría sin el punto.
    private var puntoInicial: GeoPoint? = null
    private var enPantalla = false
    // Lotes del proyecto (KMZ), por id, para resaltar el del punto.
    private val lotes = HashMap<Int, Polygon>()
    private val colorLote = HashMap<Int, Int>()
    private var loteActivo: Int? = null

    init {
            Log.e("NATIVEMAP", "OSM INIT START")

        Configuration.getInstance().load(
            context,
            context.getSharedPreferences("osmdroid", Context.MODE_PRIVATE)
        )
        Configuration.getInstance().userAgentValue = context.packageName
        setTileSource(TileSourceFactory.MAPNIK)
        setMultiTouchControls(true)
        setBuiltInZoomControls(true)
        // Atribución obligatoria de los tiles de OpenStreetMap.
        overlays.add(CopyrightOverlay(context))
    }

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        when (ev.action) {
            MotionEvent.ACTION_DOWN -> {
                lastTouchX = ev.x
                lastTouchY = ev.y
            }
            MotionEvent.ACTION_UP -> {
                val dx = Math.abs(ev.x - lastTouchX)
                val dy = Math.abs(ev.y - lastTouchY)
                if (dx < 10 && dy < 10) {
                    val geoPoint = projection.fromPixels(ev.x.toInt(), ev.y.toInt()) as GeoPoint
                    placeMarker(geoPoint)
                    onLocationSelected?.invoke(geoPoint.latitude, geoPoint.longitude)
                }
            }
        }
        return super.dispatchTouchEvent(ev)
    }

    private fun placeMarker(point: GeoPoint) {
        if (marker == null) {
            marker = Marker(this).apply {
                setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_BOTTOM)
            }
            overlays.add(marker)
        }
        marker?.position = point
        invalidate()
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        onResume()
        enPantalla = true
        val p = puntoInicial
        if (p != null) {
            controller.setZoom(19.0)
            controller.setCenter(p)
            placeMarker(p)
        } else {
            controller.setZoom(16.0)
            // Estadio Nemesio Camacho El Campín — centro por defecto cuando aún
            // no hay una ubicación capturada para el registro.
            controller.setCenter(GeoPoint(4.648, -74.077))
        }
    }

    override fun onDetachedFromWindow() {
        onPause()
        super.onDetachedFromWindow()
    }

    fun setCenter(lat: Double, lng: Double) {
        val point = GeoPoint(lat, lng)
        puntoInicial = point
        if (!enPantalla) return
        if (zoomLevelDouble < 18.0) controller.setZoom(19.0)
        controller.setCenter(point)
        placeMarker(point)
    }

    private fun colorCuadrilla(c: String): Int = when (c) {
        "C1" -> Color.parseColor("#E4572E")
        "C2" -> Color.parseColor("#2E86AB")
        "C3" -> Color.parseColor("#7B2CBF")
        "C4" -> Color.parseColor("#F18F01")
        "C5" -> Color.parseColor("#2A9D8F")
        else -> Color.parseColor("#6C757D")
    }

    private fun conAlfa(color: Int, alfa: Int) =
        Color.argb(alfa, Color.red(color), Color.green(color), Color.blue(color))

    /** JSON: [{ id, c: cuadrilla, a: [[lng, lat], ...] }, ...] */
    fun setLotes(json: String?) {
        lotes.values.forEach { overlays.remove(it) }
        lotes.clear()
        colorLote.clear()
        if (json.isNullOrBlank()) { invalidate(); return }
        try {
            val arr = JSONArray(json)
            for (k in 0 until arr.length()) {
                val o = arr.getJSONObject(k)
                val id = o.getInt("id")
                val anillo = o.getJSONArray("a")
                val puntos = ArrayList<GeoPoint>(anillo.length())
                for (j in 0 until anillo.length()) {
                    val q = anillo.getJSONArray(j)
                    puntos.add(GeoPoint(q.getDouble(1), q.getDouble(0)))
                }
                val color = colorCuadrilla(o.optString("c"))
                val pol = Polygon(this).apply {
                    setPoints(puntos)
                    outlinePaint.color = color
                    outlinePaint.strokeWidth = 3f
                    fillPaint.color = conAlfa(color, 30)
                    // Sin globo de info: el toque coloca el marcador (dispatchTouchEvent).
                    setOnClickListener { _, _, _ -> false }
                }
                lotes[id] = pol
                colorLote[id] = color
                // Debajo del marcador
                overlays.add(0, pol)
            }
            loteActivo?.let { resaltar(it, true) }
        } catch (e: Exception) {
            Log.e("NATIVEMAP", "lotes inválidos", e)
        }
        invalidate()
    }

    private fun resaltar(id: Int, si: Boolean) {
        val pol = lotes[id] ?: return
        val color = colorLote[id] ?: return
        pol.outlinePaint.strokeWidth = if (si) 8f else 3f
        pol.fillPaint.color = conAlfa(color, if (si) 90 else 30)
    }

    fun setLoteActivo(id: Int?) {
        loteActivo?.let { resaltar(it, false) }
        loteActivo = id
        id?.let { resaltar(it, true) }
        invalidate()
    }


    

override fun onPause() {
    super.onPause()
    // osmdroid recomienda esto
}

override fun onResume() {
    super.onResume()
}
}