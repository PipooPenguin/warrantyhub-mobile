import { Linking, Pressable, ScrollView } from "react-native";
import { router } from "expo-router";
import * as Application from "expo-application";
import { APP_ENV, DIAGNOSTICS_ENABLED } from "@/lib/sentry";
import { Row, Section } from "@/ui";

export default function Settings() {
  return (
    <ScrollView>
      <Section title="Privacy">
        <Row label="The camera is only used to read QR codes. No images are saved." />
        <Row label="The app displays public warranty and coverage details." />
        <Row label="Crash reports exclude warranty lookup codes and request data." />
      </Section>

      <Section>
        <Pressable onPress={() => Linking.openSettings()}>
          <Row label="Camera permission" value="Open Settings" />
        </Pressable>
        <Row label="Version" value={`${Application.nativeApplicationVersion ?? "dev"} (${Application.nativeBuildVersion ?? "-"}) ${APP_ENV}`} />
        {APP_ENV !== "production" && (
          <Pressable
            accessibilityRole="button"
            disabled={!DIAGNOSTICS_ENABLED}
            onPress={() => router.push("/diagnostics")}
          >
            <Row label="Sentry Diagnostics" value={DIAGNOSTICS_ENABLED ? "Open" : "DSN missing"} />
          </Pressable>
        )}
      </Section>
    </ScrollView>
  );
}
