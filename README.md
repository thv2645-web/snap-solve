# SnapSolve

Snap a photo of any **Math or STEM** problem and automatically get a clear, step-by-step solution on **iOS & Android**.

Built with **React Native (Expo SDK 58 + TypeScript)**, configurable **Vision AI** (**Google Gemini** or **OpenAI**), and a built-in **Offline Math Solver** powered by `mathjs` so core algebra, calculus, and unit calculations work even without an internet connection or API key.

## Features

- **Point, Snap & Auto-Solve** — Full-screen live camera viewfinder with corner framing brackets, flash cycling, front/back switch, subject focus chips (`Auto`, `Math`, `Physics`, `Chemistry`), gallery import, and instant automatic solving on capture.
- **Dual Vision AI Providers** — Switch anytime in **Settings** between:
  - **Google Gemini** (`gemini-3.8-flash` default, `gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-4-carbon`)
  - **OpenAI Responses API** (`gpt-6.1-terra` default, `gpt-6.2-sol`, `gpt-6-luna`, `gpt-6.3-astra`)
  - Or enter any custom model ID.
- **Built-in Offline Math Solver** — Automatically kicks in when no API key is configured, in Offline-Only mode, or when a network error occurs while solving text expressions. Handles:
  - Arithmetic, fractions, powers, roots, and trig/log expressions
  - Linear equations (`3(x - 2) = 2x + 5`)
  - Quadratic equations with real, repeated, or complex roots (`2x^2 - 7x + 3 = 0`)
  - 2×2 systems of linear equations (`2x + y = 11; x - y = 1`)
  - Symbolic derivatives (`d/dx (3x^3 - 5x^2 + 2x - 8)`)
  - Algebraic simplification (`simplify 2x + 3x - 4`)
  - Unit conversions & physics calculations (`100 degC to degF`, `9.8 m/s^2 * 5 kg`)
- **Step-by-Step Solution Screen** — Highlighted final answer card, verification check, collapsible steps, **Edit & Re-solve** to fix OCR typos, one-tap copy to clipboard, favorites, and an interactive **Follow-Up AI Tutor**.
- **Searchable History** — Local history (up to 100 solved problems) with optional saved thumbnails, subject filters, and favorites.
- **On-Device Security** — API keys entered in Settings are stored locally in the iOS Keychain / Android Keystore via `expo-secure-store`.

## Quick Start

```bash
git clone https://github.com/thv2645-web/snap-solve.git
cd snap-solve
npm install
npx expo start
```

Scan the QR code printed in your terminal using **Expo Go** on iOS or Android (or press `i` / `a` / `w` for simulator, emulator, or web).

## Configuring Vision AI (Gemini or OpenAI)

### Option A — In-App Settings (Recommended)
1. Open the **Settings** tab inside SnapSolve.
2. Choose **Google Gemini** or **OpenAI**.
3. Paste your API key from [Google AI Studio](https://aistudio.google.com/) or the [OpenAI Platform](https://platform.openai.com/).
4. Tap **Save Key**, then **Test** to verify connectivity.

Keys saved in Settings remain strictly on your device via `expo-secure-store` (with `AsyncStorage` fallback on web).

### Option B — Optional Local `.env`
Copy `.env.example` to `.env` for local dev convenience:

```bash
cp .env.example .env
```

> **Note:** `EXPO_PUBLIC_*` environment variables are embedded into client bundles. Never commit a real `.env` file or ship personal keys in public builds.

## Project Structure

```text
snap-solve/
├── App.tsx                       # Root shell (Scan / History / Settings / Solution)
├── index.ts                      # Expo entry point
├── app.json                      # Permissions, plugins, icons & splash config
├── assets/                       # App icon, adaptive icon, splash & favicon
├── src/
│   ├── components/               # BottomTabBar, StepCard, ScanningOverlay, ManualSolveModal
│   ├── constants/                # Model presets, sample problems, dark theme palette
│   ├── context/                  # AppContext state & persistence orchestration
│   ├── screens/                  # CameraScreen, SolutionScreen, HistoryScreen, SettingsScreen
│   ├── solver/                   # Prompts, JSON parser, Gemini, OpenAI, offlineMathSolver, tests
│   ├── storage/                  # secureKeys, settingsStorage, historyStorage
│   ├── types/                    # Domain types & SolverError
│   └── utils/                    # imageProcessor (SDK 58), formatters
└── .github/workflows/ci.yml      # Automated typecheck & Vitest suite
```

## Development & Testing

```bash
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm test            # Run Vitest unit tests
npm run test:watch  # Watch mode for tests
```
