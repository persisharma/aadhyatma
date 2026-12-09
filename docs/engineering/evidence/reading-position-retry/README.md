# Reading position recovery

The screenshots show the production Gita chapter list rendered with React Native Web in Chromium at 360 × 740. **Before** uses `dd86a0e`. **After** uses the PR. The four-language sheet shows the top of the same screen at Large, with the notice text enlarged by a further 35% in the browser. Its columns are English, Hindi, Gujarati and Kannada.

[Before](before.webp) · [After](after.webp) · [Four languages](languages.webp)

## Run the source-screen prototype

Use Node 22 or newer and the checkout's installed mobile dependencies. In a separate directory install `react@19.1.0`, `react-dom@19.1.0` and `react-native-web@0.21.2`. From an empty output directory run:

```sh
node /path/to/preview.cjs /path/to/checkout/mobile /path/to/web/node_modules
```

Open `index.html` in Chromium. For a second language or size use, for example, `index.html?lang=kn&size=L`. The mock rejects the initial progress read and its two automatic retries. After four seconds, press Retry, then chapter 2. The prototype displays the destination supplied by the production chapter card. Repeat in a second output directory pointing to the base checkout for the before case. The preview adapts navigation, safe areas, gradients, offline artwork and sharing to a browser. It reads anonymous fixture data and uses the app’s fonts from the local checkout.

The mobile integration test exercises the reader, pager callback, Sacred Books card and resume sheet with the repository’s Jest native test harness. Run it from `mobile`:

```sh
npx jest --runInBand --runTestsByPath src/screens/__tests__/readingPositionRetry.test.tsx src/contexts/__tests__/ReadingProgressContext.test.tsx
```
