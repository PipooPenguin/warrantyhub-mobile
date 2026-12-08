import { useState } from "react";
import { Text } from "react-native";
import { router, Stack } from "expo-router";
import * as Sentry from "@sentry/react-native";
import { initSentry } from "@/lib/sentry";
import { LookupContext } from "@/lib/lookupContext";
import { C } from "@/ui";

initSentry();

function RootLayout() {
  const [token, setToken] = useState<string | null>(null);

  return (
    <LookupContext.Provider value={{ token, setToken }}>
      <Stack screenOptions={{ contentStyle: { backgroundColor: C.bg }, headerBackTitle: "Back", headerTintColor: C.brand, headerTitleStyle: { color: C.text } }}>
        <Stack.Screen
          name="index"
          options={{
            title: "Warranty Lookup",
            headerRight: () => (
              <Text onPress={() => router.push("/settings")} style={{ color: C.brand, fontSize: 16 }}>
                Settings
              </Text>
            ),
          }}
        />
        <Stack.Screen name="scan" options={{ title: "Scan QR code" }} />
        <Stack.Screen name="warranty" options={{ title: "Warranty" }} />
        <Stack.Screen name="settings" options={{ title: "Settings" }} />
        <Stack.Screen name="diagnostics" options={{ title: "Diagnostics" }} />
      </Stack>
    </LookupContext.Provider>
  );
}

// Capture React render errors in native builds.
export default Sentry.wrap(RootLayout);
