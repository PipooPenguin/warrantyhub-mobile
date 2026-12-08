import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Linking, StyleSheet, Text, View } from "react-native";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { router, useFocusEffect } from "expo-router";
import { LookupContext } from "@/lib/lookupContext";
import { parseQrPayload } from "@/lib/qr";
import { Button, C, Card } from "@/ui";

const openSettings = () => Linking.openSettings();

export default function Scan() {
  const { setToken } = useContext(LookupContext);
  const [permission, requestPermission, refreshPermission] = useCameraPermissions();
  const [hint, setHint] = useState("Point the camera at the QR code.");
  const [cameraFailed, setCameraFailed] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [focused, setFocused] = useState(false);
  const handled = useRef(false);

  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state === "active") refreshPermission().catch(() => setCameraFailed(true));
    });
    return () => subscription.remove();
  }, [refreshPermission]);

  const manualEntry = () => router.dismissTo("/");

  if (!permission?.granted || cameraFailed) {
    return (
      <Card style={{ marginTop: 16 }}>
        <Text style={s.p}>{cameraFailed
          ? "The camera is unavailable. You can still enter the lookup code."
          : "Camera access is needed to scan the QR code. No images are saved."}</Text>
        {!cameraFailed && permission && (permission.canAskAgain ? (
          <Button title="Allow camera" onPress={() => requestPermission().catch(() => setCameraFailed(true))} />
        ) : (
          <Button title="Open Settings" onPress={() => openSettings().catch(() => setCameraFailed(true))} />
        ))}
        <Button title="Enter lookup code instead" variant="secondary" onPress={manualEntry} />
      </Card>
    );
  }

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (handled.current) return;
    const token = parseQrPayload(data);
    if (!token) {
      setHint("This QR code is not a warranty code.");
      return;
    }
    handled.current = true;
    setToken(token);
    router.replace("/warranty");
  };

  return (
    <View style={{ flex: 1 }}>
      {focused && foreground && (
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={onScanned}
          onMountError={() => setCameraFailed(true)}
        />
      )}
      <View pointerEvents="none" style={s.overlay}>
        <View style={s.frame} />
      </View>
      <Text style={s.hint}>{hint}</Text>
      <Button title="Enter lookup code instead" variant="secondary" onPress={manualEntry} />
    </View>
  );
}

const s = StyleSheet.create({
  p: { fontSize: 15, color: C.muted, lineHeight: 21 },
  overlay: { ...StyleSheet.absoluteFillObject, bottom: 100, alignItems: "center", justifyContent: "center" },
  frame: { width: 240, height: 240, borderWidth: 2, borderColor: "#fff", borderRadius: 12 },
  hint: { padding: 16, fontSize: 15, textAlign: "center", backgroundColor: "#fff" },
});
