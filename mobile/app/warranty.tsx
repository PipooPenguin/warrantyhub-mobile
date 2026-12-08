import { useContext, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useWarranty } from "@/hooks/useWarranty";
import { LookupContext } from "@/lib/lookupContext";
import { formatDate } from "@/lib/warrantyStatus";
import { Button, C, Card, Row, Section } from "@/ui";

const RETRYABLE = ["OFFLINE", "TIMEOUT", "RATE_LIMITED", "SERVER"];

export default function WarrantyScreen() {
  const { token } = useContext(LookupContext);
  if (!token) {
    return (
      <Card style={{ marginTop: 16 }}>
        <Text style={s.errorText}>Scan or enter a lookup code to see a warranty.</Text>
        <Button title="Start lookup" onPress={() => router.replace("/")} />
      </Card>
    );
  }
  return <WarrantyResult token={token} />;
}

function WarrantyResult({ token }: { token: string }) {
  const { state, retry } = useWarranty(token);
  const retryAt = state.status === "error" ? state.error.retryAt : 0;
  const [retryReadyAt, setRetryReadyAt] = useState(0);

  useEffect(() => {
    if (!retryAt) return;
    const timer = setTimeout(() => setRetryReadyAt(retryAt), Math.max(0, retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [retryAt]);

  if (state.status === "loading") return <ActivityIndicator style={{ marginTop: 48 }} />;

  if (state.status === "error") {
    return (
      <Card style={{ marginTop: 16 }}>
        <Text style={s.errorText}>{state.error.message}</Text>
        {RETRYABLE.includes(state.error.kind) && retryReadyAt >= retryAt && <Button title="Try again" onPress={retry} />}
        <Button title="Back" variant="secondary" onPress={() => router.back()} />
      </Card>
    );
  }

  const w = state.data;
  const statusColor = w.status === "Expired" ? "#cf222e" : "#1a7f37";
  const fields: [string, string][] = [
    ["Certificate no.", w.warrantyNumber],
    ["Activated", formatDate(w.activationDate)],
    ["Valid until", formatDate(w.expirationDate)],
  ];

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Certificate card */}
      <Card style={{ marginTop: 16 }}>
        <View style={s.head}>
          <Text style={s.caption}>Warranty certificate</Text>
          <Text style={[s.status, { color: statusColor }]}>{w.status}</Text>
        </View>
        <Text style={s.name}>{w.productName}</Text>
        <View style={s.grid}>
          {fields.map(([label, value]) => (
            <View key={label} style={s.cell}>
              <Text style={s.cellLabel}>{label}</Text>
              <Text style={s.cellValue} numberOfLines={1}>
                {value}
              </Text>
            </View>
          ))}
        </View>

      </Card>

      <Section title="Coverage">
        <Row label={w.coverageDetails} />
      </Section>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  caption: { fontSize: 13, color: C.muted },
  status: { fontSize: 13, fontWeight: "600" },
  name: { fontSize: 20, fontWeight: "600", color: C.text },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 16, rowGap: 12 },
  cell: { width: "50%", paddingRight: 8 },
  cellLabel: { fontSize: 12, color: C.muted },
  cellValue: { fontSize: 15, fontWeight: "500", color: C.text, marginTop: 2 },
  errorText: { fontSize: 15, color: C.text, lineHeight: 21 },
});
