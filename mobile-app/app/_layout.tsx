import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { Analytics } from '@vercel/analytics/react';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { GameStateProvider } from '@/store/GameState';

export const unstable_settings = {
  anchor: '(tabs)',
};

const SITE_URL = 'https://wordle-unlimited-party.vercel.app';
const SITE_TITLE = 'Wordle Unlimited Party – Multiplayer Word Game';
const SITE_DESCRIPTION = 'Play unlimited Wordle with friends. Create a room, share a code, and solve on a shared board or play on your own.';

const websiteStructuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Wordle Unlimited Party',
  alternateName: 'Wordle Party',
  url: `${SITE_URL}/`,
};

const appStructuredData = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Wordle Unlimited Party',
  applicationCategory: 'GameApplication',
  operatingSystem: 'Web',
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
  featureList: [
    'Unlimited Wordle puzzles',
    'Solo and party modes',
    'Real-time multiplayer boards',
    'Difficulty levels',
    'Hints and answer meanings',
  ],
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <GameStateProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Head>
          <title>{SITE_TITLE}</title>
          <meta name="description" content={SITE_DESCRIPTION} />
          <meta name="robots" content="index,follow" />
          <meta name="theme-color" content="#08201A" />
          <meta name="application-name" content="Wordle Unlimited Party" />
          <link rel="canonical" href={SITE_URL} />
          <link rel="icon" type="image/png" sizes="96x96" href="/icons/wordle-tile-v1-96.png" />
          <link rel="apple-touch-icon" sizes="180x180" href="/icons/wordle-tile-v1-180.png" />
          <link rel="manifest" href="/site.webmanifest" />
          <meta name="keywords" content="wordle unlimited, wordle multiplayer, word game online, play wordle with friends, wordle party" />
          <meta property="og:type" content="website" />
          <meta property="og:title" content={SITE_TITLE} />
          <meta property="og:description" content={SITE_DESCRIPTION} />
          <meta property="og:url" content={SITE_URL} />
          <meta property="og:site_name" content="Wordle Unlimited Party" />
          <meta property="og:image" content={`${SITE_URL}/party-illustration.png`} />
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:title" content={SITE_TITLE} />
          <meta name="twitter:description" content={SITE_DESCRIPTION} />
          <meta name="twitter:image" content={`${SITE_URL}/party-illustration.png`} />
          <script type="application/ld+json">{JSON.stringify(websiteStructuredData)}</script>
          <script type="application/ld+json">{JSON.stringify(appStructuredData)}</script>
        </Head>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="how-to-play" options={{ headerShown: false }} />
          <Stack.Screen name="features" options={{ headerShown: false }} />
          <Stack.Screen name="leaderboard" options={{ headerShown: false }} />
          <Stack.Screen name="privacy" options={{ headerShown: false }} />
          <Stack.Screen name="terms" options={{ headerShown: false }} />
          <Stack.Screen name="contact" options={{ headerShown: false }} />
          <Stack.Screen name="modal" options={{ headerShown: false }} />
        </Stack>
        <StatusBar style="auto" />
        <Analytics />
      </ThemeProvider>
    </GameStateProvider>
  );
}
