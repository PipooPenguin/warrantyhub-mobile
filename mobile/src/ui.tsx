import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";

export const C = { text: "#111", muted: "#6b6b6b", line: "#e5e5e5", bg: "#f2f2f2", brand: "#0B5FFF" };

/** White rounded container – used by every block so screens look consistent. */
export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      {title && <Text style={s.title}>{title}</Text>}
      <Card style={{ padding: 0, overflow: "hidden" }}>
        {/* negative margin hides the last row's divider */}
        <View style={{ marginBottom: -1 }}>{children}</View>
      </Card>
    </View>
  );
}

export function Row({ label, value, color }: { label: string; value?: string; color?: string }) {
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      {value !== undefined && <Text style={[s.value, color ? { color } : null]}>{value}</Text>}
    </View>
  );
}

export function Button({ title, onPress, variant = "primary" }: { title: string; onPress: () => void; variant?: "primary" | "secondary" }) {
  const primary = variant === "primary";
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.btn, !primary && s.btnSecondary, pressed && { opacity: 0.7 }]}>
      <Text style={[s.btnText, !primary && { color: C.brand }]}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: "#fff", borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 16, marginHorizontal: 16 },
  section: { marginTop: 24 },
  title: { fontSize: 13, color: C.muted, marginBottom: 6, marginLeft: 32 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderColor: C.line, gap: 12 },
  label: { fontSize: 15, color: C.text, flex: 1 },
  value: { fontSize: 15, color: C.muted, textAlign: "right", maxWidth: "60%" },
  btn: { backgroundColor: C.brand, paddingVertical: 13, borderRadius: 8, alignItems: "center", marginTop: 12 },
  btnSecondary: { backgroundColor: "#fff", borderWidth: 1, borderColor: C.brand },
  btnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
