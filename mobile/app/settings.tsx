import { useRef } from "react";
import { Linking, Pressable, ScrollView } from "react-native";
import { router } from "expo-router";
import * as Application from "expo-application";
import { APP_ENV, DIAGNOSTICS_ENABLED } from "@/lib/sentry";
import { Row, Section } from "@/ui";

export default function Settings() {
  const taps = useRef(0);
  const onVersionTap = () => {
    if (DIAGNOSTICS_ENABLED && ++taps.current >= 5) {
      taps.current = 0;
      router.push("/diagnostics");
    }
  };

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
        <Pressable onPress={onVersionTap}>
          <Row label="Version" value={`${Application.nativeApplicationVersion ?? "dev"} (${Application.nativeBuildVersion ?? "-"}) ${APP_ENV}`} />
        </Pressable>
      </Section>
    </ScrollView>
  );
}
