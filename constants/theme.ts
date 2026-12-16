// Tokens de diseño del formulario. Paleta de marca, "Propuesta 2":
// base Noche/Nublado, Bengala solo como firma (paso actual, foco),
// Gramilla = completo, Día = pendiente, Malta = error, Euforia = info.
// Los colores de marca SIEMPRE llevan texto Noche encima (contraste AA).
// Fuente: Inter (cargada en app/_layout.tsx).

export const colors = {
  primary: "#161616",   // Noche: botón principal, selección, títulos
  bengala: "#FF5C24",   // firma de marca: foco del campo, paso actual
  lime: "#BAF486",      // Gramilla: "completo"
  onLime: "#161616",
  dia: "#F4F386",       // Día: "pendiente"
  euforia: "#DEB5FF",   // Euforia: avisos informativos
  error: "#601200",     // Malta
  alerta: "#E8590C",    // naranja de alerta: actas devueltas (solo iconos/bordes)
  textSecondary: "#5E5E5E",
  text: "#161616",
  background: "#F9F9F9", // Nublado
  surface: "#F1F1F1",
  border: "#E4E4E4",
  borderStrong: "#C8C8C8",
  white: "#FFFFFF",
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;

export const typography = {
  title: { fontSize: 22, fontFamily: fonts.bold },
  section: { fontSize: 18, fontFamily: fonts.bold },
  body: { fontSize: 16, fontFamily: fonts.regular },
  label: { fontSize: 14, fontFamily: fonts.semibold },
  caption: { fontSize: 13, fontFamily: fonts.regular },
} as const;

export const shadow = {
  shadowColor: "#000",
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.06,
  shadowRadius: 6,
  elevation: 1,
} as const;

export const MIN_TOUCH = 48;
export const INPUT_HEIGHT = 52;

export default { colors, spacing, radius, fonts, typography, shadow };
