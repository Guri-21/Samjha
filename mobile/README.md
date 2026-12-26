# Samjha on a phone

The same teach-back check as the website, as a React Native app built with Expo.
The policy facts, scoring rules and conversation come from `../src/shared`, so
the website and the app cannot drift apart.

## Run it on your phone

You need Node 22.13 or newer, and your phone and computer on the same Wi-Fi.

```bash
cd mobile
npm install
npx expo start
```

Install **Expo Go** from the App Store or Play Store, then scan the QR code
(iPhone: with the Camera app; Android: inside Expo Go). If the phone cannot
connect, use `npx expo start --tunnel`.

Turn off silent mode to hear Samjha speak.

## Answering by voice

Expo Go does not include speech recognition, so there the app asks for typed
answers. To answer by voice, build the app itself:

```bash
npx expo run:ios --device      # needs a Mac with Xcode
npx expo run:android --device  # needs Android Studio
```

## Server

The app uses `https://samjha.onrender.com`. To use your own, start the main
project with `npm start` and pass your computer's address:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.5:3000 npx expo start
```

| Situation | What the app does |
|---|---|
| Server asleep, slow or not reachable | The built-in scorer runs on the phone |
| Result cannot be sent | Keeps it on screen with a **Send again** button |
| Microphone refused or not available | Switches to typed answers |

## Code

```
src/App.js      header, language, and which screen is showing
src/screens.js  one function per stage of the check
src/parts.js    buttons, progress dots, microphone and typing box
src/voice.js    speech output and speech recognition
src/api.js      the server, and scoring on the phone when it is away
__tests__/      the whole check played through the screens, and the voice code
```

```bash
npm test
```

## Limits

- Speech recognition uses Apple's or Google's service, which may process the
  audio on their servers. Samjha itself stores no audio.
- An unsent result is lost if the app is closed.
