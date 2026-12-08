import { useContext, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { router } from "expo-router";
import { normalizeManualInput } from "@/lib/qr";
import { LookupContext } from "@/lib/lookupContext";
import { useOnline } from "@/hooks/useOnline";
import { Button, C, Card } from "@/ui";

export default function Home() {
  const { setToken } = useContext(LookupContext);
  const online = useOnline();
  const [input, setInput] = useState("");
  const [error, setError] = useState("");

  const lookup = () => {
    if (!online) return setError("You're offline.");
    const token = normalizeManualInput(input);
    if (!token) return setError("Enter the 32-character warranty lookup code.");
    setError("");
    setToken(token);
    router.push("/warranty");
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: 16 }}>
      {!online && <Text style={s.offline}>No internet connection.</Text>}

      <Pressable style={s.hero} onPress={() => router.push("/scan")}>
        <Text style={s.heroTitle}>Check your warranty</Text>
        <Text style={s.heroSub}>Scan the QR code on your product.</Text>
        <Text style={s.heroBtn}>Scan QR code</Text>
      </Pressable>

      <Text style={s.title}>Or enter the lookup code</Text>
      <Card>
        <TextInput
          value={input}
          onChangeText={(value) => { setInput(value); setError(""); }}
          placeholder="32-character lookup code"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="search"
          onSubmitEditing={lookup}
          style={s.input}
        />
        {!!error && <Text style={s.error}>{error}</Text>}
        <Button title="Look up" variant="secondary" onPress={lookup} />
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: C.brand, borderRadius: 12, padding: 20, marginHorizontal: 16 },
  heroTitle: { color: "#fff", fontSize: 22, fontWeight: "700" },
  heroSub: { color: "#dce6ff", fontSize: 15, marginTop: 4 },
  heroBtn: { backgroundColor: "#fff", color: C.brand, fontSize: 16, fontWeight: "600", textAlign: "center", paddingVertical: 13, borderRadius: 8, marginTop: 16, overflow: "hidden" },
  title: { fontSize: 13, color: C.muted, marginTop: 24, marginBottom: 6, marginLeft: 32 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 12, fontSize: 16 },
  error: { color: "#cf222e", marginTop: 6 },
  offline: { marginHorizontal: 16, marginBottom: 12, color: "#cf222e" },
});
