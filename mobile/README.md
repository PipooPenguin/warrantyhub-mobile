# Customer app specification

Use Expo, React Native and TypeScript. Build a lookup screen with **Scan QR code** and **Enter lookup code**, followed by a result screen showing the digital warranty details.

Request camera permission when a user opens the scanner. Include manual entry for denied permissions and devices without a usable camera. Show loading, invalid code, unavailable warranty, rate-limited and service error states. Allow retry after a recoverable network error.

The result displays product name, warranty number, coverage start and end, and coverage details. An expired warranty remains readable and shows its status. Add a support link once the dealer form URL has been configured for the environment.
