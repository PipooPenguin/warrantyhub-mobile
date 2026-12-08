import { Alert, ScrollView } from "react-native";
import { Redirect } from "expo-router";
import * as Sentry from "@sentry/react-native";
import { DIAGNOSTICS_ENABLED } from "@/lib/sentry";
import { Button, Section } from "@/ui";

async function sendTestError() {
  const id = Sentry.captureException(new Error("WarrantyHub diagnostics test"));
  const flushed = await Sentry.flush();
  Alert.alert(flushed ? "Test event queued to Sentry" : "Sentry flush timed out", `Event ID: ${id}`);
}

export default function Diagnostics() {
  if (!DIAGNOSTICS_ENABLED) return <Redirect href="/settings" />;

  return (
    <ScrollView>
      <Section title="Sentry diagnostics">
        <Button title="Send test error" onPress={sendTestError} />
        <Button title="Trigger native test crash" variant="secondary" onPress={() => {
          Alert.alert("Crash test", "This will close the app. Reopen it to upload the crash report.", [
            { text: "Cancel", style: "cancel" },
            { text: "Crash app", style: "destructive", onPress: () => Sentry.nativeCrash() },
          ]);
        }} />
      </Section>
    </ScrollView>
  );
}
